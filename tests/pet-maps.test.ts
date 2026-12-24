// The floor's pet on every map (server/dog.ts, server/dog-ground.ts): where it goes about its day on the
// ones that aren't the office, where it calls at a worker, and what happens when the map changes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Dog, type DogEnv } from '../src/server/dog.js';
import { mapGround, officeGround } from '../src/server/dog-ground.js';
import { mapNews } from '../src/server/ws/handlers/settings.js';
import type { DogState } from '../src/shared/dog.js';
import { DESKS } from '../src/shared/layout.js';
import { lineFor } from '../src/shared/lineup.js';
import { BUILTIN_MAPS, OFFICE_PLAN, checkCustomMaps, planOf, type MapPlan } from '../src/shared/maps/index.js';
import { NavGrid, deskPoint, officeNav, type Pt } from '../src/shared/nav.js';
import type { PeerInfo, WorkerInfo } from '../src/shared/protocol.js';
import { CAT_GIRL_VOICE, DOG_VOICE } from '../src/client/features/dog/voice';

const MAPS = BUILTIN_MAPS.map((m) => planOf(m.id));
const floorDir = () => mkdtempSync(path.join(tmpdir(), 'pet-maps-'));
const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const soon = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const worker = (id: string, deskId: string, more: Partial<WorkerInfo> = {}) => ({ id, deskId, kind: 'agent', status: 'needs_input', acked: false, createdAt: 1, waitingSince: 1, ...more }) as WorkerInfo;

/** How high the dais or one of its steps is at `p` (0 on the floor), as the builders put them up. */
function daisAt(plan: MapPlan, [x, z]: Pt): number {
  const { throne: t, dais: d } = plan;
  if (!t || !d) return 0;
  const along = (x - t.x) * Math.sin(t.rotY) + (z - t.z) * Math.cos(t.rotY);
  const across = Math.abs((x - t.x) * Math.cos(t.rotY) - (z - t.z) * Math.sin(t.rotY));
  return across < d.width / 2 && along > 2.4 - d.depth && along < 2.4 + d.steps * 0.7 ? d.height : 0;
}

/** On the hall's floor: inside its walls, in nothing, and off the dais and the dungeon's opening. */
function onFloor(plan: MapPlan, p: Pt, what: string) {
  const [x, z] = p;
  const where = `${plan.id}: ${what} (${x.toFixed(2)}, ${z.toFixed(2)})`;
  const b = plan.bounds;
  assert.ok(x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ, `${where} is inside the hall`);
  for (const [x0, x1, z0, z1] of plan.obstacles!.rects) assert.ok(!(x > x0 && x < x1 && z > z0 && z < z1), `${where} is in something`);
  for (const [cx, cz, r] of plan.obstacles!.circles) assert.ok(Math.hypot(x - cx, z - cz) >= r, `${where} is in something round`);
  assert.equal(daisAt(plan, p), 0, `${where} is on the dais`);
  if (plan.dungeon) {
    const [x0, x1, z0, z1] = plan.dungeon.opening;
    assert.ok(!(x > x0 && x < x1 && z > z0 && z < z1), `${where} is over the dungeon stairs`);
  }
}

function wayOnFloor(plan: MapPlan, way: Pt[], what: string) {
  for (let i = 1; i < way.length; i++) {
    const n = Math.max(1, Math.ceil(dist(way[i - 1], way[i]) / 0.1));
    for (let k = 0; k <= n; k++) onFloor(plan, [way[i - 1][0] + ((way[i][0] - way[i - 1][0]) * k) / n, way[i - 1][1] + ((way[i][1] - way[i - 1][1]) * k) / n], what);
  }
}

/** A pet on a map that can be changed under it, with what it sent. */
function petOn(plan: MapPlan, more: Partial<DogEnv> = {}, dir = floorDir()) {
  const at = { plan };
  const sent: DogState[] = [];
  const pet = new Dog('floor-a', dir, { workers: () => [], people: () => [], send: (s) => sent.push(s), plan: () => at.plan, ...more });
  return { pet, sent, at };
}

for (const plan of MAPS) {
  const ground = mapGround(plan);
  const nav = ground.nav();

  test(`${plan.id}: its places to lie down are on the floor, apart, and it can walk between all of them`, () => {
    assert.ok(ground.rests.length >= 4, `${ground.rests.length} places`);
    for (const a of ground.rests) {
      onFloor(plan, a.at, 'a place to lie');
      for (const b of ground.rests) {
        if (a === b) continue;
        assert.ok(dist(a.at, b.at) > 3, 'apart');
        const way = nav.route(a.at, b.at);
        assert.deepEqual(way.at(-1), b.at);
        wayOnFloor(plan, way, 'a walk');
      }
    }
  });

  test(`${plan.id}: anywhere it can stand it can walk to, clear of everything`, () => {
    const home = ground.home().at;
    let n = 0;
    for (let x = plan.bounds.minX + 0.25; x < plan.bounds.maxX; x += 1) {
      for (let z = plan.bounds.minZ + 0.25; z < plan.bounds.maxZ; z += 1) {
        if (!nav.walkable(x, z)) continue;
        n++;
        wayOnFloor(plan, nav.route(home, [x, z]), 'a walk');
      }
    }
    assert.ok(n > 200, `${n} places to wander to`);
  });

  test(`${plan.id}: it naps and calls beside the right worker, whichever seat it's in`, () => {
    for (const d of plan.byId.values()) {
      const sits = deskPoint(d, 0, d.station ? 0.55 : 0.85);
      for (const side of [-1, 1]) {
        const stops = [{ what: 'calling', ...ground.call(d, side, 'seat', ground.home().at) }];
        if (!d.station) stops.push({ what: 'napping', ...ground.nap(d, side) });
        for (const { what, at } of stops) {
          onFloor(plan, at, `${what} at ${d.label}`);
          assert.ok(dist(at, sits) < 2, `${plan.id}: ${what} ${dist(at, sits).toFixed(2)} m from ${d.label}`);
          if (d.station) continue;
          for (const o of plan.byId.values()) if (o !== d && !o.station) assert.ok(dist(at, deskPoint(o, 0, 0.85)) > dist(at, sits), `${plan.id}: ${what} at ${d.label} is nearer ${o.label}`);
        }
        const { at, face } = stops[0] as { at: Pt; face: number };
        assert.ok(Math.cos(face - Math.atan2(sits[0] - at[0], sits[1] - at[1])) > 0.9, 'calling, it faces the worker');
      }
    }
  });

  test(`${plan.id}: it calls beside a worker that's up in the line, in nobody's spot`, () => {
    plan.lineup.forEach((s, i) => {
      const { at, face } = ground.call(plan.desks[0], 1, String(i), ground.home().at);
      onFloor(plan, at, `calling at spot ${i + 1}`);
      for (const o of plan.lineup) assert.ok(dist(at, [o.x, o.z]) > 0.5, 'not where someone in line stands');
      // At the front they may be up on the dais, where it doesn't go: it's at the foot of it.
      if (!daisAt(plan, [s.x, s.z])) assert.ok(dist(at, [s.x, s.z]) < 1.5, `${plan.id}: spot ${i + 1} is ${dist(at, [s.x, s.z]).toFixed(2)} m off`);
      else assert.ok(dist(at, [s.x, s.z]) < 4.5, `${plan.id}: spot ${i + 1} is ${dist(at, [s.x, s.z]).toFixed(2)} m off`);
      assert.ok(Math.cos(face - Math.atan2(s.x - at[0], s.z - at[1])) > 0.99, 'facing them');
    });
  });

  test(`${plan.id}: a worker that needs input lines up, and it runs to them there, by a clear way`, async () => {
    const ws = [worker('done', plan.desks[1].id, { status: 'done' }), worker('w1', plan.desks[0].id, { waitingSince: 5 })];
    const { pet } = petOn(plan, { workers: () => ws });
    pet.onWorker(ws[1]);
    await soon();
    const s = pet.view();
    pet.stop();
    assert.deepEqual([s.act, s.workerId], ['bark', 'w1']);
    // Needing input goes before being done, however long that's been.
    assert.deepEqual(lineFor(plan, ws).map((w) => w.id), ['w1', 'done']);
    assert.deepEqual(s.path.at(-1), ground.call(plan.desks[0], 1, '0', s.path[0]).at);
    wayOnFloor(plan, s.path, 'running to a worker');
  });
}

test('it goes to the seat of one that stays there: a board agent, one in a meeting, or with the line full', async () => {
  const plan = planOf('bunker');
  const full = plan.lineup.map((_, i) => worker(`l${i}`, plan.desks[i].id));
  const cases: [WorkerInfo, WorkerInfo[]][] = [
    [worker('w1', plan.stations[0].id), []],
    [worker('w1', plan.meeting[1].id, { meeting: 'm' } as Partial<WorkerInfo>), []],
    [worker('w1', plan.desks[12].id, { waitingSince: 9 }), full],
  ];
  for (const [w, others] of cases) {
    const { pet } = petOn(plan, { workers: () => [...others, w] });
    pet.onWorker(w);
    await soon();
    const s = pet.view();
    pet.stop();
    const d = plan.byId.get(w.deskId)!;
    assert.equal(s.workerId, 'w1');
    assert.ok(dist(s.path.at(-1)!, deskPoint(d, 0, d.station ? 0.55 : 0.85)) < 2, d.label);
  }
});

test('it goes along with the worker it calls at when the line moves up', async () => {
  const plan = planOf('bunker');
  const first = worker('a', plan.desks[0].id, { waitingSince: 1 });
  const second = worker('b', plan.desks[1].id, { waitingSince: 2 });
  let ws = [first, second];
  const { pet, sent } = petOn(plan, { workers: () => ws });
  pet.onWorker(second);
  await soon();
  const before = pet.view().path.at(-1)!;
  // Nothing about the line changed: it stays put.
  const n = sent.length;
  pet.onWorker(second);
  await soon();
  assert.equal(sent.length, n);
  ws = [{ ...first, status: 'working', acked: true }, second];
  pet.onWorker(ws[0]);
  await soon();
  const s = pet.view();
  pet.stop();
  assert.deepEqual([s.act, s.workerId], ['bark', 'b']);
  assert.ok(Math.abs(before[1] - s.path.at(-1)![1] - 1.3) < 0.6, 'a spot further up');
});

test('a map change moves it to a valid place there and tells everyone, whatever it was doing, and back', async () => {
  const w = worker('w1', DESKS[0].id, { status: 'working', acked: true });
  const { pet, sent, at } = petOn(OFFICE_PLAN, { workers: () => [w] });
  // Under a desk in the office, on its way out by where it came in.
  const inside = pet as unknown as { nap(w: WorkerInfo): void; exit?: Pt; follow?: unknown };
  inside.nap(w);
  assert.ok(inside.exit);
  for (const plan of [...MAPS, OFFICE_PLAN]) {
    at.plan = plan;
    const n = sent.length;
    pet.mapChanged();
    assert.equal(sent.length, n + 1, 'its new state is sent, once');
    const s = sent.at(-1)!;
    assert.deepEqual([s.path.length, s.speed, s.act, s.workerId], [1, 0, 'lie', undefined], 'at rest, its old leg dropped');
    assert.equal(inside.exit, undefined);
    if (plan === OFFICE_PLAN) assert.ok(officeNav().walkable(...s.path[0]) && s.path[0][0] > 11, 'on the lounge rug');
    else onFloor(plan, s.path[0], 'where it is now');
    assert.deepEqual(pet.here(), s.path[0]);
    pet.mapChanged();
    assert.equal(sent.length, n + 1, 'the same map again changes nothing');
  }
  pet.stop();
});

test('after a map change it goes back to calling at whoever still needs input', async () => {
  const w = worker('w1', DESKS[3].id);
  const { pet, at } = petOn(OFFICE_PLAN, { workers: () => [w] });
  pet.onWorker(w);
  await soon();
  assert.equal(pet.view().act, 'bark');
  at.plan = planOf('castle');
  pet.mapChanged();
  await soon(400);
  const s = pet.view();
  pet.stop();
  assert.deepEqual([s.act, s.workerId], ['bark', 'w1']);
  wayOnFloor(planOf('castle'), s.path, 'on the new map');
});

test('the map goes out before where the pet is on it', () => {
  const said: string[] = [];
  const maps = { pick: () => 'bunker', state: () => ({}), plan: () => planOf('bunker') };
  const floors = new Map([['a', { dog: { mapChanged: () => said.push('dog') } }]]);
  const ctx = { maps, floors, clients: new Map(), broadcast: (m: { t: string }) => said.push(m.t), toastAll: () => said.push('toast') } as never;
  mapNews(ctx, 'office', 'Ada');
  // An edit to the map everyone's on doesn't change which one is picked, but it moves things.
  mapNews(ctx, 'bunker');
  assert.deepEqual(said, ['map', 'dog', 'toast', 'map', 'dog']);
});

test('the office opening on another map has it there from the start, its name, breed and coat kept', () => {
  const dir = floorDir();
  const first = petOn(OFFICE_PLAN, {}, dir);
  first.pet.setBreed('catgirl');
  first.pet.setCoat(2);
  first.pet.rename('Mochi');
  const saved = readFileSync(path.join(dir, 'dog.json'), 'utf8');
  first.at.plan = planOf('bunker');
  first.pet.mapChanged();
  first.pet.stop();
  const { pet } = petOn(planOf('bunker'), {}, dir);
  pet.stop();
  const s = pet.view();
  assert.deepEqual([s.name, s.breed, s.coat], ['Mochi', first.pet.kind, 2]);
  onFloor(planOf('bunker'), s.path[0], 'where it starts');
  assert.equal(readFileSync(path.join(dir, 'dog.json'), 'utf8'), saved);
});

test('it is petted, and follows people, on the hall’s own floor only', async () => {
  const plan = planOf('castle');
  const me = (y: number, x: number, z: number) => ({ id: 'p', name: 'Ada', floor: 'floor-a', x, y, z, rotY: 0, moving: false }) as unknown as PeerInfo;
  const people: PeerInfo[] = [];
  const { pet } = petOn(plan, { people: () => people });
  const [x, z] = pet.here();
  // Down in the dungeon, under where it lies.
  assert.equal(pet.pet(me(-4.6, x, z)), false);
  assert.equal(pet.pet(me(0, x + 1, z)), true);
  assert.deepEqual([pet.view().act, pet.view().petBy], ['wag', 'Ada']);
  const follow = (p: PeerInfo) => {
    people.splice(0, people.length, p);
    (pet as unknown as { startFollow(id: string, ms: number): void }).startFollow('p', 10_000);
    return pet.view();
  };
  // Up on the throne: it waits at the foot of the dais.
  const s = follow(me(plan.dais!.height, plan.throne!.x, plan.throne!.z));
  assert.equal(s.following, 'p');
  wayOnFloor(plan, s.path, 'following');
  assert.equal(follow(me(-4.6, 0, 22)).following, undefined);
  pet.stop();
});

test('a map of your own works with nothing more in its file, even with a corner walled off', () => {
  // Two rows of pillars shut off the south-west corner of a castle of your own.
  const props = [...Array.from({ length: 5 }, (_, i) => ({ kind: 'pillar', x: -11.4 + i * 1.6, z: 19 })), ...Array.from({ length: 7 }, (_, i) => ({ kind: 'pillar', x: -5, z: 19 + i * 1.6 }))];
  const [map] = checkCustomMaps([{ file: 'mine.json', json: { id: 'mine', name: 'Mine', extends: 'castle', throne: null, herald: null, lineup: null, dungeon: null, sendHome: null, props } }]);
  assert.equal(map.error, undefined);
  const plan = planOf('mine', [map]);
  const ground = mapGround(plan);
  assert.ok(new NavGrid(plan.bounds, plan.obstacles!).walkable(-9, 25), 'there is floor in the corner');
  assert.ok(!ground.nav().walkable(-9, 25), 'which it can’t get to');
  for (const r of ground.rests) {
    onFloor(plan, r.at, 'a place to lie');
    wayOnFloor(plan, ground.nav().route(ground.home().at, r.at), 'a walk');
  }
  const { pet } = petOn(plan);
  onFloor(plan, pet.here(), 'where it starts');
  pet.stop();
});

test('the office is as it was: its rug, under its desks, and out in front of the kiosks', () => {
  const g = officeGround(() => 0);
  assert.deepEqual(g.rests.map((r) => r.at), [[16, 1.6], [16, -1.5], [14.8, 1.9], [11.8, 2.4], [11.8, -2.6], [14.6, -1.3]]);
  assert.equal(g.nav(), officeNav(0));
  const d = DESKS[0];
  assert.deepEqual(g.nap(d, 1), { at: deskPoint(d, 0.8, 1.3), under: deskPoint(d, 0.45, 0.15), face: d.rotY });
  assert.deepEqual(g.call(d, -1, 'seat', [0, 0]).at, deskPoint(d, -0.75, 1.45));
  const k = OFFICE_PLAN.stations[0];
  assert.deepEqual(g.call(k, 1, 'seat', [0, 0]).at, deskPoint(k, 0.6, -1.1));
});

test('the hint bar only talks of desks and the lounge in the office', () => {
  for (const v of [DOG_VOICE, CAT_GIRL_VOICE]) {
    assert.match(v.doing('nap', false, 'Ada'), /under Ada's desk/);
    for (const act of ['nap', 'lie'] as const) for (const moving of [true, false]) assert.doesNotMatch(v.doing(act, moving, 'Ada', undefined, false), /desk|the lounge/);
  }
});
