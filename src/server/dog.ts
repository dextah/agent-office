import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { DESK_BY_ID, type DeskDef } from '../shared/layout.js';
import { DOG_COATS, cleanDogName, dogAt, dogDefaults, legSeconds, type DogAct, type DogState } from '../shared/dog.js';
import { knownPet, type PetKind } from '../shared/pets.js';
import type { MapPlan } from '../shared/maps/index.js';
import { deskPoint, type Pt } from '../shared/nav.js';
import type { PeerInfo, WorkerInfo } from '../shared/protocol.js';
import { mapGround, officeGround, toward, type Ground } from './dog-ground.js';

// ---- Its day ------------------------------------------------------------------------------------

const TROT = 1.3;
const RUN = 3.4;
/** How long a pat lasts, wag and all. */
const PET_MS = 2600;

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T>(xs: readonly T[]): T => xs[Math.floor(Math.random() * xs.length)];
const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Needs input and nobody has answered yet. */
export function callsForDog(w: WorkerInfo): boolean {
  return w.status === 'needs_input' && !w.acked && DESK_BY_ID.has(w.deskId);
}

type Mode = 'lounge' | 'nap' | 'wander' | 'follow' | 'bark' | 'pet';

export interface DogEnv {
  workers(): WorkerInfo[];
  /** Everyone on this floor, where they stand now. */
  people(): PeerInfo[];
  /** To everyone on this floor. */
  send(dog: DogState): void;
  /** How many rows the floor's back office is built out, for getting round its desks too (see WING). */
  wing?(): number;
  /** The map the building's on, for getting round it; without it, the office. */
  plan?(): MapPlan;
}

type Leg = Omit<DogState, 'name' | 'coat' | 'breed' | 'elapsed'> & { start: number };

/**
 * A floor's dog. It naps under the desks of workers who are busy, trots after people for a while,
 * sniffs around and hangs out on the lounge rug. When a worker needs input it drops everything, runs
 * to that desk and barks (the browsers do the barking; see client/features/dog/world.ts). On a map of
 * its own (the castle, say) it does the same about the hall: dog-ground.ts says where. Its name is kept
 * in the floor's .agent-office/dog.json; its coat and breed come from the floor's id (see dogDefaults).
 */
export class Dog {
  private name: string;
  private coat: number;
  private breed: PetKind;
  private readonly fallbackName: string;
  private readonly file: string;
  private leg: Leg;
  private mode: Mode = 'lounge';
  private timer?: NodeJS.Timeout;
  /** Workers waiting on an answer, and since when. It goes to whoever has waited longest. */
  private calling = new Map<string, number>();
  /** Crawled under a desk from here, so it comes out the same way. */
  private exit?: Pt;
  private follow?: { id: string; until: number };
  /** Its nap is ending (its worker stopped working); it gets up once, however many updates follow. */
  private waking = false;
  private lastPet = 0;
  private stopped = false;
  private readonly office = officeGround(() => this.env.wing?.() ?? 0);
  /** The map it's on, and where it goes about its day there. */
  private plan?: MapPlan;
  private ground: Ground = this.office;
  /** Where the worker it's calling at was when it set off (see Ground.place). */
  private callPlace = '';

  constructor(
    readonly floorId: string,
    dataDir: string,
    private env: DogEnv,
  ) {
    const d = dogDefaults(floorId);
    this.fallbackName = d.name;
    this.coat = d.coat;
    this.file = path.join(dataDir, 'dog.json');
    const saved = this.load();
    this.name = saved.name ?? d.name;
    this.breed = saved.breed ?? d.breed;
    if (saved.coat !== undefined) this.coat = saved.coat;
    // Lying on the rug when the office opens, and up and about a few seconds later.
    this.leg = this.settle();
    this.wake(rand(3000, 8000));
  }

  /** Lying down on the map the building's on, as if it had been there a while. */
  private settle(): Leg {
    this.plan = this.env.plan?.();
    this.ground = !this.plan || this.plan.style === 'office' ? this.office : mapGround(this.plan);
    const { at, face } = this.ground.home();
    return { path: [at], speed: 0, act: 'lie', face: face + rand(-0.6, 0.6), start: Date.now() - 60_000 };
  }

  /**
   * The building may be on another map now (or its own was edited): it's lying down somewhere there,
   * whatever it was up to, and everyone's told. Call it once they've heard about the map, which is when
   * their pages forget where the pet was (see client/features/dog).
   */
  mapChanged() {
    if (this.stopped || this.env.plan?.() === this.plan) return;
    this.mode = 'lounge';
    this.exit = this.follow = undefined;
    this.waking = false;
    this.leg = this.settle();
    this.send();
    // Somebody still waiting is called at in their new place.
    this.wake(this.nextCall() ? 300 : rand(3000, 8000));
  }

  view(): DogState {
    const { start, ...leg } = this.leg;
    return { name: this.name, coat: this.coat, breed: this.breed, ...leg, elapsed: Date.now() - start };
  }

  /** Where it is right now. */
  here(): Pt {
    const p = dogAt(this.leg, (Date.now() - this.leg.start) / 1000);
    return [p.x, p.z];
  }

  /** What it is: a dog's breed, or the cat girl. */
  get kind(): PetKind {
    return this.breed;
  }

  get dogName(): string {
    return this.name;
  }

  /** A worker on this floor changed. */
  onWorker(w: WorkerInfo) {
    const calls = callsForDog(w);
    if (calls && !this.calling.has(w.id)) {
      this.calling.set(w.id, Date.now());
      // Drop everything, except finishing a pat.
      if (this.mode !== 'bark' && this.mode !== 'pet') return this.wake(0);
    } else if (!calls && this.calling.delete(w.id) && this.mode === 'bark' && this.leg.workerId === w.id) {
      return this.wake(rand(800, 1600));
    }
    // Its worker stopped working: time to get up.
    if (this.mode === 'nap' && !this.waking && this.leg.workerId === w.id && w.status !== 'working') {
      this.waking = true;
      this.wake(rand(1500, 4000));
    }
    // The line moved up, or it got into it: go along with it.
    const at = this.mode === 'bark' ? this.env.workers().find((x) => x.id === this.leg.workerId) : undefined;
    if (at && callsForDog(at) && this.placeOf(at) !== this.callPlace) this.wake(0);
  }

  onWorkerGone(workerId: string) {
    this.calling.delete(workerId);
    if ((this.mode === 'bark' || this.mode === 'nap') && this.leg.workerId === workerId) this.wake(rand(800, 1600));
  }

  /** Someone gave it a pat: it stops, turns to them and wags for everyone to see. */
  pet(by: PeerInfo): boolean {
    if (by.floor !== this.floorId || !this.ground.level(by.y, 1)) return false;
    const now = Date.now();
    if (now - this.lastPet < 400) return false;
    const at = this.here();
    if (Math.hypot(by.x - at[0], by.z - at[1]) > 3.5) return false;
    this.lastPet = now;
    const workerId = this.mode === 'bark' || this.mode === 'nap' ? this.leg.workerId : undefined;
    this.mode = 'pet';
    this.go([at], 0, 'wag', { face: toward(at, [by.x, by.z]), petBy: by.name, workerId });
    this.wake(PET_MS, () => {
      // Back to the worker that needs someone; otherwise tag along with whoever petted it for a bit.
      if (this.nextCall()) return this.think();
      const p = this.env.people().find((q) => q.id === by.id);
      if (p && p.y < 0.5 && this.ground.level(p.y, 0.5) && Math.random() < 0.7) return this.startFollow(p.id, rand(10_000, 20_000));
      this.think();
    });
    return true;
  }

  /** Renames it ('' goes back to its first name). Answers with the name it has now. */
  rename(raw: string): string {
    this.name = cleanDogName(raw) || this.fallbackName;
    this.save();
    this.send();
    return this.name;
  }

  /** Makes it another breed, or the cat girl, for everyone on the floor; undefined when there's no such pet. */
  setBreed(raw: unknown): PetKind | undefined {
    const breed = knownPet(raw);
    if (!breed) return undefined;
    this.breed = breed;
    this.save();
    this.send();
    return breed;
  }

  /** Gives it another coat, for everyone on the floor; false when there's no such coat. */
  setCoat(raw: unknown): boolean {
    if (!Number.isInteger(raw) || (raw as number) < 0 || (raw as number) >= DOG_COATS.length) return false;
    this.coat = raw as number;
    this.save();
    this.send();
    return true;
  }

  private save() {
    try {
      writeFileSync(this.file, JSON.stringify({ name: this.name, breed: this.breed, coat: this.coat }, null, 2), { mode: 0o600 });
    } catch (err) {
      console.error(`agent-office: couldn't save the dog's name: ${(err as Error).message}`);
    }
  }

  stop() {
    this.stopped = true;
    clearTimeout(this.timer);
  }

  private load(): { name?: string; breed?: PetKind; coat?: number } {
    if (!existsSync(this.file)) return {};
    try {
      const saved = JSON.parse(readFileSync(this.file, 'utf8')) as { name?: unknown; breed?: unknown; coat?: unknown };
      return {
        name: typeof saved.name === 'string' ? cleanDogName(saved.name) || undefined : undefined,
        breed: knownPet(saved.breed),
        coat: Number.isInteger(saved.coat) && (saved.coat as number) >= 0 && (saved.coat as number) < DOG_COATS.length ? (saved.coat as number) : undefined,
      };
    } catch {
      return {};
    }
  }

  private send() {
    this.env.send(this.view());
  }

  private wake(ms: number, fn: () => void = () => this.think()) {
    clearTimeout(this.timer);
    if (this.stopped) return;
    this.timer = setTimeout(fn, ms);
  }

  /** Starts a leg from where it is now. */
  private go(pathPts: Pt[], speed: number, act: DogAct, extra: Pick<DogState, 'face' | 'workerId' | 'following' | 'petBy'> = {}) {
    this.leg = { path: pathPts, speed, act, ...extra, start: Date.now() };
    this.send();
  }

  /** Walks to `to` (out from under a desk first, if it's under one) and says how long that takes, in ms. */
  private walkTo(to: Pt, speed: number, act: DogAct, extra: Pick<DogState, 'face' | 'workerId' | 'following'> = {}, last?: Pt): number {
    const from = this.here();
    const pts: Pt[] = [from];
    let start = from;
    // Still under the desk (or on its way in), not just somewhere on the way there.
    if (this.exit && !this.ground.nav().walkable(from[0], from[1])) {
      pts.push(this.exit);
      start = this.exit;
    }
    this.exit = undefined;
    pts.push(...this.ground.nav().route(start, to).slice(1));
    if (last) pts.push(last);
    this.go(pts, speed, act, extra);
    return legSeconds(this.leg) * 1000;
  }

  /** The worker that has waited longest for an answer. */
  private nextCall(): WorkerInfo | undefined {
    const byId = new Map(this.env.workers().map((w) => [w.id, w]));
    let best: WorkerInfo | undefined;
    let since = Infinity;
    for (const [id, t] of this.calling) {
      const w = byId.get(id);
      if (!w || !callsForDog(w)) {
        this.calling.delete(id);
        continue;
      }
      if (t < since) {
        since = t;
        best = w;
      }
    }
    return best;
  }

  /** Where a worker waiting on someone is: in its seat, or up in the line. */
  private placeOf(w: WorkerInfo): string {
    return this.ground.place(w, () => this.env.workers());
  }

  /** Picks what to do next. */
  private think() {
    if (this.stopped) return;
    this.waking = false;
    const call = this.nextCall();
    if (call) return this.barkAt(call);
    // Only at a desk or a bean bag: a board agent's kiosk has nothing to curl up under.
    const busy = this.env.workers().filter((w) => w.status === 'working' && DESK_BY_ID.has(w.deskId) && !DESK_BY_ID.get(w.deskId)?.station);
    const people = this.env.people().filter((p) => p.y < 0.5 && this.ground.level(p.y, 0.5));
    const was = this.mode;
    const options: [number, () => void][] = [
      [was === 'lounge' ? 1 : 2.5, () => this.lounge()],
      [1.5, () => this.wander()],
    ];
    if (busy.length) options.push([was === 'nap' ? 1.5 : 3, () => this.nap(pick(busy))]);
    if (people.length) options.push([was === 'follow' ? 0.5 : 2, () => this.startFollow(pick(people).id, rand(15_000, 30_000))]);
    let roll = Math.random() * options.reduce((n, [w]) => n + w, 0);
    for (const [w, fn] of options) {
      roll -= w;
      if (roll <= 0) return fn();
    }
    options[0][1]();
  }

  private lounge() {
    this.mode = 'lounge';
    const at = this.here();
    const { rests } = this.ground;
    const away = rests.filter((r) => dist(r.at, at) > 1);
    const spot = pick(away.length ? away : rests);
    const ms = this.walkTo(spot.at, TROT, 'lie', { face: spot.face + rand(-0.7, 0.7) });
    this.wake(ms + rand(20_000, 45_000));
  }

  private wander() {
    this.mode = 'wander';
    const at = this.here();
    let spot: Pt = at;
    const { bounds } = this.ground;
    const nav = this.ground.nav();
    for (let i = 0; i < 30; i++) {
      const p: Pt = [rand(bounds.minX + 1, bounds.maxX - 1), rand(bounds.minZ + 1, bounds.maxZ - 1)];
      if (nav.walkable(p[0], p[1]) && dist(p, at) > 4) {
        spot = p;
        break;
      }
    }
    const ms = this.walkTo(spot, TROT, 'sniff');
    this.wake(ms + rand(4000, 9000));
  }

  /** Curls up under a busy worker's desk, at its feet, or behind its bench on a map with long tables. */
  private nap(w: WorkerInfo) {
    const desk = this.ground.seat(w.deskId)!;
    this.mode = 'nap';
    const { at, face, under } = this.ground.nap(desk, this.sideOf(desk));
    const ms = this.walkTo(at, TROT, 'nap', { workerId: w.id, face }, under);
    if (under) this.exit = at;
    this.wake(ms + rand(30_000, 70_000));
  }

  private startFollow(id: string, ms: number) {
    this.mode = 'follow';
    this.follow = { id, until: Date.now() + ms };
    this.followStep();
  }

  /** Every second or so: keep up with them, and sit when they stop. */
  private followStep() {
    const f = this.follow;
    const p = f && this.env.people().find((q) => q.id === f.id);
    // Gone upstairs (or down to the dungeon): it doesn't do stairs.
    if (!f || !p || Date.now() > f.until || !this.ground.level(p.y, 1.5)) {
      this.follow = undefined;
      return this.think();
    }
    const person: Pt = [p.x, p.z];
    const behind = this.ground.nav().nearestWalkable([p.x - Math.sin(p.rotY) * 1.1, p.z - Math.cos(p.rotY) * 1.1]);
    const end = this.leg.path[this.leg.path.length - 1];
    const along = this.leg.act === 'sit' && this.leg.following === p.id;
    // Someone standing still who just turns around doesn't need it circling round behind them.
    const settled = along && ((!p.moving && dist(end, person) < 1.8 && dist(end, person) > 0.4) || dist(end, behind) < 0.8);
    if (!settled) {
      const at = this.here();
      if (dist(at, behind) < 0.8) this.go([at], 0, 'sit', { face: toward(at, person), following: p.id });
      else this.walkTo(behind, dist(at, behind) > 4 ? RUN * 0.8 : 1.8, 'sit', { face: toward(behind, person), following: p.id });
    }
    this.wake(900, () => this.followStep());
  }

  /** Runs to a worker that needs input, at its desk or in the line, and barks at it. */
  private barkAt(w: WorkerInfo) {
    const desk = this.ground.seat(w.deskId)!;
    const place = this.placeOf(w);
    const already = this.mode === 'bark' && this.leg.workerId === w.id && this.callPlace === place;
    this.mode = 'bark';
    this.follow = undefined;
    if (!already) {
      this.callPlace = place;
      const { at, face } = this.ground.call(desk, this.sideOf(desk), place, this.here());
      this.walkTo(at, RUN, 'bark', { workerId: w.id, face });
    }
    // Checks now and then that it's still the one to bark at.
    this.wake(5000);
  }

  /** Which end of a desk (-1 or +1 along its width) is nearer. */
  private sideOf(desk: DeskDef): number {
    const at = this.here();
    const s = desk.station ? -1.1 : 1.3;
    return dist(at, deskPoint(desk, 1, s)) <= dist(at, deskPoint(desk, -1, s)) ? 1 : -1;
  }
}
