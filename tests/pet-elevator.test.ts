// The floor's pet (server/dog-ground.ts) and the elevator in a map's hall (shared/maps/elevator.ts): it
// keeps out of the shaft and from lying at its doors, wherever a map puts it and whoever rides it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Dog } from '../src/server/dog.js';
import { mapGround } from '../src/server/dog-ground.js';
import { BUILTIN_MAPS, OFFICE_PLAN, checkCustomMaps, planOf, type MapPlan } from '../src/shared/maps/index.js';
import type { Pt } from '../src/shared/nav.js';
import type { PeerInfo } from '../src/shared/protocol.js';

/** A lift further up the castle's hall, and one standing free in the middle of the bunker's. */
const custom = checkCustomMaps([
  { file: 'moved.json', json: { id: 'moved', name: 'Moved', extends: 'castle', elevator: { z: 9 } } },
  { file: 'free.json', json: { id: 'free', name: 'Free', extends: 'bunker', elevator: { x: 0, z: 14, rotY: Math.PI } } },
]);
const MAPS = [...BUILTIN_MAPS.map((m) => planOf(m.id)), planOf('moved', custom), planOf('free', custom)];

/** How far `p` is from the elevator's shaft (0 in it). */
function fromShaft(plan: MapPlan, [x, z]: Pt): number {
  const [x0, x1, z0, z1] = plan.elevator!.rect;
  return Math.hypot(x - Math.max(x0, Math.min(x1, x)), z - Math.max(z0, Math.min(z1, z)));
}

function keepsOut(plan: MapPlan, way: Pt[], what: string) {
  for (let i = 0; i < way.length; i++) {
    const [a, b] = [way[Math.max(0, i - 1)], way[i]];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.05));
    for (let k = 0; k <= n; k++) {
      const p: Pt = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
      assert.ok(fromShaft(plan, p) > 0, `${plan.id}: ${what} goes through the elevator at (${p[0].toFixed(2)}, ${p[1].toFixed(2)})`);
    }
  }
}

for (const plan of MAPS) {
  test(`${plan.id}: the pet never lies in the elevator or at its doors, nor walks through it`, () => {
    assert.ok(plan.elevator, 'it has one');
    const { front, rect } = plan.elevator;
    const ground = mapGround(plan);
    const nav = ground.nav();
    for (let x = rect[0] + 0.05; x < rect[1]; x += 0.1) for (let z = rect[2] + 0.05; z < rect[3]; z += 0.1) assert.ok(!nav.walkable(x, z), 'nowhere in the shaft is somewhere to stand');
    for (const { at } of ground.rests) {
      assert.ok(fromShaft(plan, at) > 0.3, `${plan.id}: lies in the elevator`);
      assert.ok(Math.hypot(at[0] - front[0], at[1] - front[1]) > 2, `${plan.id}: lies at the elevator's doors`);
    }
    // From each place it lies, and from in front of the doors, to anywhere it can stand.
    assert.ok(nav.walkable(...front), 'it can walk up to the doors');
    for (const from of [front, ...ground.rests.map((r) => r.at)]) {
      for (let x = plan.bounds.minX + 0.25; x < plan.bounds.maxX; x += 1) {
        for (let z = plan.bounds.minZ + 0.25; z < plan.bounds.maxZ; z += 1) if (nav.walkable(x, z)) keepsOut(plan, nav.route(from, [x, z]), 'a walk');
      }
    }
    // Napping behind each seat and calling at it, or at a spot in the line.
    for (const d of plan.byId.values()) {
      for (const side of [-1, 1]) {
        keepsOut(plan, [ground.call(d, side, 'seat', front).at], `calling at ${d.label}`);
        if (!d.station) keepsOut(plan, [ground.nap(d, side).at], `napping at ${d.label}`);
      }
    }
    plan.lineup.forEach((_, i) => keepsOut(plan, [ground.call(plan.desks[0], 1, String(i), front).at], `calling at spot ${i + 1}`));
  });

  test(`${plan.id}: it follows someone to the elevator and waits outside`, () => {
    const lift = plan.elevator!;
    const rider = { id: 'p', name: 'Ada', floor: 'floor-a', x: lift.car[0], y: 0, z: lift.car[1], rotY: lift.rotY, moving: false } as unknown as PeerInfo;
    const pet = new Dog('floor-a', mkdtempSync(path.join(tmpdir(), 'pet-elevator-')), { workers: () => [], people: () => [rider], send: () => {}, plan: () => plan });
    (pet as unknown as { startFollow(id: string, ms: number): void }).startFollow('p', 10_000);
    const s = pet.view();
    pet.stop();
    assert.equal(s.following, 'p');
    keepsOut(plan, s.path, 'following');
  });
}

test('changing between maps with elevators, each floor has its pet out of the shaft', () => {
  const at = { plan: OFFICE_PLAN };
  const floors = ['a', 'b'].map((id) => new Dog(id, mkdtempSync(path.join(tmpdir(), 'pet-elevator-')), { workers: () => [], people: () => [], send: () => {}, plan: () => at.plan }));
  for (const plan of [...MAPS, OFFICE_PLAN, ...MAPS.toReversed()]) {
    at.plan = plan;
    for (const pet of floors) {
      pet.mapChanged();
      // What someone riding to that floor is told (dogView): at rest, on this map's floor.
      const s = pet.view();
      assert.deepEqual([s.path.length, s.act], [1, 'lie']);
      if (plan !== OFFICE_PLAN) assert.ok(mapGround(plan).nav().walkable(...s.path[0]) && fromShaft(plan, s.path[0]) > 0.3, `${plan.id}: where it is`);
    }
  }
  for (const pet of floors) pet.stop();
});
