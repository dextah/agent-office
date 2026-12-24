import * as THREE from 'three';
import { BARK_EVERY_S, BARK_FOR_S, dogAt, legSeconds, type DogAct, type DogState } from '../../../shared/dog';
import type { Theme } from '../../../shared/protocol';
import type { Interactable } from '../../world/types';
import { disposeSprite, textSprite } from '../../world/toon';
import type { PetSounds, Voice } from './voice';

/** What it's doing, as it's animated: one of its acts, or on its way there at a walk or, in a hurry, a run. */
export type Act = DogAct | 'walk' | 'run';

/**
 * Meters a second from which it runs (a dog gallops) rather than walks. The server trots it at 1.3 and has it
 * keep up with someone at 1.8 or 2.7, or run at 3.4; trotting at 1.8 a dog's legs would be a blur.
 */
const RUN_FROM = 1.6;

/**
 * A floor's pet, as everyone on the floor sees it, whatever it is: it goes where the server says (see
 * shared/dog.ts), calls at a worker that needs input, and has its name tag and bubbles over it. What it
 * looks like and how it moves are its subclass's: Dog (world.ts) and CatGirl (catgirl/). Forward is +z.
 */
export abstract class FloorPet {
  readonly root = new THREE.Group();
  readonly interactable: Interactable = { kind: 'dog', x: 0, z: 0, radius: 1.5 };
  /** Holds the model, and lifts it off the floor for the little hop it gives with a call. */
  protected body = new THREE.Group();
  private tag: THREE.Sprite | null = null;
  private tagName = '';
  private bubble: { sprite: THREE.Sprite; kind: string; until: number } | null = null;

  protected state: DogState | null = null;
  /** performance.now() when the current leg began. */
  private start = 0;
  private arriveAt = 0;
  private nextBark = 0;
  private barks = 0;
  /** Seconds since its last call, for its mouth and the hop. */
  protected callT = 9;
  protected t = 0;
  private placed = false;

  constructor(
    readonly voice: Voice,
    private sounds: PetSounds,
    /** Someone already has this worker's terminal open, so there's no one to call for. */
    private hushed: (workerId: string) => boolean,
  ) {
    this.root.add(this.body);
    this.root.visible = false;
    this.root.userData.interact = this.interactable;
  }

  /** Its breed and colors, each time the server says what it's up to; null when there's no pet. */
  protected abstract look(state: DogState | null): void;
  /** Poses it. `snap`: it's just been put somewhere, so there's nothing to ease or fade from. */
  protected abstract animate(dt: number, act: Act, speed: number, snap: boolean): void;
  /** How high its name tag and its bubbles float now. */
  protected abstract heights(): { tag: number; bubble: number };
  /** Dresses it up for a holiday; null takes it all off. */
  abstract setCostume(theme: Theme | null): void;

  /** Nothing to pet in a building without floors. */
  get interactables(): Interactable[] {
    return this.state ? [this.interactable] : [];
  }

  get name(): string {
    return this.state?.name ?? '';
  }

  /** A new leg of its day from the server; `start` is when it began, on performance.now()'s clock. */
  sync(state: DogState | null, start: number) {
    this.state = state;
    this.start = start;
    this.root.visible = !!state;
    this.look(state);
    if (!state) {
      this.placed = false;
      return;
    }
    if (state.name !== this.tagName) this.setTag(state.name);
    this.arriveAt = start + legSeconds(state) * 1000;
    // The next call on its schedule (a page opened halfway through picks up where it's at).
    const since = (performance.now() - this.arriveAt) / 1000;
    const k = since <= 0.3 ? 0 : Math.ceil(since / BARK_EVERY_S);
    this.nextBark = this.arriveAt + k * BARK_EVERY_S * 1000;
    this.barks = k;
    // Just petted (not a pat from before this page loaded).
    if (state.act === 'wag' && state.petBy && performance.now() - start < 1000) {
      const p = dogAt(state, 0);
      this.voice.petted(this.sounds, p.x, p.z);
      this.say('wag', this.voice.happy, 2.2);
    }
  }

  /** What it's up to, for the hint bar: "napping under Ada's desk". */
  doing(workerName: (id: string) => string | undefined, personName: (id: string) => string | undefined, inOffice = true): string {
    const s = this.state;
    if (!s) return '';
    if (s.following) return `following ${personName(s.following) ?? 'someone'}`;
    const w = s.workerId ? (workerName(s.workerId) ?? 'a worker') : 'a worker';
    return this.voice.doing(s.act, performance.now() < this.arriveAt, w, s.petBy, inOffice);
  }

  update(dt: number) {
    const s = this.state;
    if (!s) return;
    this.t += dt;
    const now = performance.now();
    const at = dogAt(s, (now - this.start) / 1000);
    const pos = this.root.position;
    // Somewhere new (just synced, or a floor away): straight there, already doing whatever it's doing.
    const jump = !this.placed || Math.hypot(pos.x - at.x, pos.z - at.z) > 3;
    if (jump) {
      pos.set(at.x, 0, at.z);
      this.root.rotation.y = at.heading;
      this.placed = true;
    } else {
      const k = 1 - Math.exp(-dt * 12);
      pos.x += (at.x - pos.x) * k;
      pos.z += (at.z - pos.z) * k;
      let turn = at.heading - this.root.rotation.y;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      this.root.rotation.y += turn * (1 - Math.exp(-dt * 9));
    }
    this.interactable.x = pos.x;
    this.interactable.z = pos.z;

    // Calls out, on schedule, while nobody's seeing to the worker yet.
    if (!at.moving && s.act === 'bark' && s.workerId && now >= this.nextBark && now - this.arriveAt < BARK_FOR_S * 1000) {
      if (!this.hushed(s.workerId)) {
        const times = this.barks === 0 ? 3 : 2;
        this.voice.call(this.sounds, at.x, at.z, times);
        this.callT = 0;
        this.say('call', Array<string>(times).fill(this.voice.word).join(' '), 1.4);
      }
      this.barks++;
      this.nextBark = this.arriveAt + this.barks * BARK_EVERY_S * 1000;
    }
    this.callT += dt;
    const act = at.moving ? (s.speed >= RUN_FROM ? 'run' : 'walk') : s.act;
    this.animate(dt, act, at.moving ? s.speed : 0, jump);
    this.float(act);
  }

  private setTag(name: string) {
    this.tagName = name;
    if (this.tag) {
      this.root.remove(this.tag);
      disposeSprite(this.tag);
    }
    this.tag = textSprite(`${this.voice.emoji} ${name}`, { bg: '#fffaf3', size: 30 });
    this.tag.position.y = this.heights().tag;
    this.root.add(this.tag);
  }

  /** A bubble over its head for a moment: "Woof!", ❤️, 💤. */
  private say(kind: string, text: string, seconds: number) {
    if (this.bubble?.kind === kind && this.bubble.sprite.userData.text === text) {
      this.bubble.until = this.t + seconds;
      return;
    }
    this.hush();
    const sprite = textSprite(text, { bg: kind === 'call' ? '#ffd6e0' : '#ffffff', size: 34 });
    sprite.userData.text = text;
    this.root.add(sprite);
    this.bubble = { sprite, kind, until: this.t + seconds };
  }

  private hush() {
    if (!this.bubble) return;
    this.root.remove(this.bubble.sprite);
    disposeSprite(this.bubble.sprite);
    this.bubble = null;
  }

  /** Its name tag and bubbles, over wherever its head is now: 💤 while it naps, gone when it's up. */
  private float(act: Act) {
    const at = this.heights();
    if (act === 'nap' && !this.bubble) this.say('nap', '💤', 1e9);
    if (this.bubble) {
      const b = this.bubble;
      if ((b.kind === 'nap' && act !== 'nap') || this.t > b.until) this.hush();
      else {
        const rise = b.kind === 'wag' ? (1 - (b.until - this.t) / 2.2) * 0.35 : Math.sin(this.t * 2) * 0.03;
        b.sprite.position.y = at.bubble + rise;
      }
    }
    if (this.tag) this.tag.position.y = at.tag;
  }
}
