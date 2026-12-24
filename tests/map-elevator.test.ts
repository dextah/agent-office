// The elevator in the hall of a map of its own (shared/maps/elevator.ts): that each built-in map has
// one clear of everything, that everyone still gets where they're going round it, and what a map of
// your own can and can't say about it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { NavGrid, pathLength, type Pt, type Rect } from '../src/shared/nav.js';
import { BUILTIN_MAPS, LIFT, checkCustomMaps, inLift, liftRect, planMap, planOf, type MapConfig } from '../src/shared/maps/index.js';

const overlap = (a: Rect, b: Rect) => Math.min(a[1], b[1]) - Math.max(a[0], b[0]) > 0.02 && Math.min(a[3], b[3]) - Math.max(a[2], b[2]) > 0.02;
const same = (a: Rect, b: Rect) => a.every((v, i) => v === b[i]);

for (const config of BUILTIN_MAPS) {
  const plan = planOf(config.id);
  const lift = plan.elevator!;

  test(`the ${config.id} has an elevator in its hall, clear of everything in it`, () => {
    assert.ok(lift);
    const b = plan.bounds;
    const [x0, x1, z0, z1] = lift.rect;
    assert.ok(x0 >= b.minX - 1e-6 && x1 <= b.maxX + 1e-6 && z0 >= b.minZ - 1e-6 && z1 <= b.maxZ + 1e-6, 'inside the hall');
    assert.ok(LIFT.height < plan.height);
    const { rects, circles } = plan.obstacles!;
    assert.equal(rects.filter((r) => same(r, lift.rect)).length, 1, "it's in the way of whoever walks there");
    for (const r of rects) if (!same(r, lift.rect)) assert.ok(!overlap(lift.rect, r), `clear of what's at ${r}`);
    for (const [x, z, r] of circles) assert.ok(Math.hypot(x - Math.max(x0, Math.min(x1, x)), z - Math.max(z0, Math.min(z1, z))) >= r - 0.02, `clear of what's round (${x}, ${z})`);
    assert.ok(inLift(lift, ...lift.car), 'its car is in it');
    assert.ok(!inLift(lift, ...lift.front), "in front of its doors isn't");
    // Up against its wall, nothing hangs behind it.
    for (const p of config.props ?? []) if (['shield', 'shutter', 'window', 'viewport', 'screen', 'map', 'sign'].includes(p.kind)) {
      const y = p.y ?? 0;
      if (y < LIFT.height) assert.ok(!overlap(lift.rect, [p.x - 0.5, p.x + 0.5, p.z - (p.width ?? 1) / 2, p.z + (p.width ?? 1) / 2]) || Math.abs(p.x) < b.maxX - 0.6, `the ${p.kind} at (${p.x}, ${p.z}) isn't behind it`);
    }
  });

  test(`in the ${config.id} everyone can walk to the elevator, their seat, the door and the line`, () => {
    const nav = new NavGrid(plan.bounds, plan.obstacles!);
    const clear = (way: Pt[], what: string) => {
      for (let i = 1; i < way.length; i++) {
        const [a, c] = [way[i - 1], way[i]];
        const n = Math.max(1, Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / 0.2));
        for (let k = 0; k <= n; k++) {
          const [x, z] = [a[0] + ((c[0] - a[0]) * k) / n, a[1] + ((c[1] - a[1]) * k) / n];
          assert.ok(nav.walkable(x, z), `${what} walks into something at (${x.toFixed(2)}, ${z.toFixed(2)})`);
        }
      }
    };
    const door: Pt = [plan.door.x, plan.door.z];
    const ends: [string, Pt][] = [['the door', door], ['the elevator', lift.front], ...plan.lineup.map((s, i): [string, Pt] => [`lineup spot ${i + 1}`, [s.x, s.z]])];
    if (plan.dungeon) ends.push(['the dungeon stairs', plan.dungeon.stairs.top]);
    if (plan.airlock) ends.push(['the airlock', plan.airlock.front]);
    for (const [what, to] of ends) assert.ok(nav.walkable(...to), `${what} is clear`);
    for (const [what, to] of ends) {
      clear(nav.route(lift.front, to), `from the elevator to ${what}`);
      for (const d of plan.byId.values()) {
        const way = nav.wayFrom(d, to);
        clear(way.slice(1), `${d.id} going to ${what}`);
        assert.ok(pathLength(way) < 3 * Math.hypot(to[0] - d.x, to[1] - d.z) + 10, `${d.id} doesn't go the long way round to ${what}`);
      }
    }
    for (const d of plan.byId.values()) for (const from of [door, lift.front]) clear(nav.wayTo(from, d).slice(0, -1), `to ${d.id}`);
  });
}

test("an elevator's own frame turns with its doors", () => {
  const at = { x: 10, z: 5 };
  const ahead = (rotY: number) => liftRect({ ...at, rotY }, 0, 0, 2, 2).map((v) => Math.round(v * 100) / 100);
  assert.deepEqual(ahead(0), [10, 10, 7, 7]);
  assert.deepEqual(ahead(Math.PI / 2), [12, 12, 5, 5]);
  assert.deepEqual(ahead(-Math.PI / 2), [8, 8, 5, 5]);
  // Its right-hand side, looking out of it at +z, is -x: at +x of its own frame a quarter turn on is -z.
  assert.deepEqual(liftRect({ ...at, rotY: Math.PI / 2 }, 1, 1, 0, 0).map((v) => Math.round(v * 100) / 100), [10, 10, 4, 4]);
});

const mine = (id: string, more: object) => ({ file: `${id}.json`, json: { id, name: id, extends: 'castle', ...more } });
/** A map of your own from nothing: no elevator, unless it says. */
const barn = (id: string, more: object = {}) => {
  const table = (x: number) => ({ x, z: 0, length: 12, seats: 6 });
  const board = (x: number, z: number) => ({ x, y: 3, z, rotY: x < 0 ? Math.PI / 2 : -Math.PI / 2, width: 4, height: 2.4 });
  return {
    file: `${id}.json`,
    json: {
      id,
      name: id,
      style: 'castle',
      hall: { width: 24, length: 34, height: 8 },
      door: { x: 0, z: 15.6 },
      tables: [table(-5), table(0), table(5)],
      stations: { issues: { x: -10.6, z: -11, rotY: -Math.PI / 2 }, queue: { x: -10.6, z: 9, rotY: -Math.PI / 2 }, pulls: { x: 10.6, z: -11, rotY: Math.PI / 2 } },
      council: { x: 0, z: -11, rotY: 0 },
      boards: { issues: board(-11.92, -7), queue: board(-11.92, 5), pulls: board(11.92, -7), services: board(11.92, 5) },
      ...more,
    },
  };
};

test("a map of your own has its parent's elevator, moves it, takes it away, or never had one", () => {
  const checked = checkCustomMaps([mine('same', {}), mine('moved', { elevator: { z: 9, label: '🛗 Up' } }), mine('none', { elevator: null }), barn('barn'), barn('lifted', { elevator: { x: 10.8, z: 11, rotY: -Math.PI / 2 } })]);
  for (const m of checked) assert.equal(m.error, undefined, `${m.file}: ${m.error}`);
  const castle = planOf('castle').elevator!;
  assert.deepEqual(planOf('same', checked).elevator, castle);
  const moved = planOf('moved', checked).elevator!;
  assert.deepEqual([moved.x, moved.z, moved.label], [castle.x, 9, '🛗 Up']);
  for (const id of ['none', 'barn']) {
    const plan = planOf(id, checked);
    assert.equal(plan.id, id, 'it loads');
    assert.equal(plan.elevator, undefined);
  }
  assert.equal(planOf('lifted', checked).elevator!.label, '🛗 Elevator');
});

test("a map whose own things stand where its parent's elevator does goes without it, and still loads", () => {
  const { x, z } = planOf('castle').elevator!;
  const checked = checkCustomMaps([
    mine('fire', { props: [{ kind: 'brazier', x, z }] }),
    mine('spawned', { spawn: { x, z } }),
    // One that extends a map that says where its elevator is has it from there, and hears about it.
    mine('base', { elevator: { z: 9 } }),
    { file: 'child.json', json: { id: 'child', name: 'child', extends: 'base', props: [{ kind: 'brazier', x, z: 9 }] } },
    // What's wrong with a map that has nothing to do with it is still what it says.
    mine('far', { door: { x: 99, z: 0 } }),
  ]);
  const by = Object.fromEntries(checked.map((m) => [m.file, m]));
  for (const id of ['fire', 'spawned']) {
    assert.equal(by[`${id}.json`].error, undefined);
    assert.equal(planOf(id, checked).id, id);
    assert.equal(planOf(id, checked).elevator, undefined);
  }
  assert.match(by['child.json'].error!, /elevator stands in something/);
  assert.match(by['far.json'].error!, /door .*outside the hall/);
});

test('a bad elevator says what is wrong with it', () => {
  const why = (elevator: unknown, base: 'castle' | 'station' | 'bunker' = 'castle') => {
    try {
      planMap({ ...BUILTIN_MAPS.find((m) => m.id === base)!, elevator } as MapConfig);
      return '';
    } catch (e) {
      return (e as Error).message;
    }
  };
  assert.match(why('here'), /elevator should be \{ x, z, rotY \}/);
  assert.match(why({ x: 'left', z: 0 }), /elevator\.x should be a number/);
  assert.match(why({ x: 0, z: 0, rotY: 1 }), /elevator\.rotY should be a quarter turn/);
  assert.match(why({ x: -11.8, z: 21, rotY: Math.PI / 2, label: 'x'.repeat(41) }), /elevator\.label should be up to 40/);
  assert.match(why({ x: -12.5, z: 21, rotY: Math.PI / 2 }), /doesn’t fit in the hall/);
  assert.match(why({ x: -11.8, z: 21, rotY: -Math.PI / 2 }), /doors open onto a wall/);
  assert.match(why({ x: -6.8, z: 6, rotY: 0 }), /stands in something/);
  assert.match(why({ x: 3.4, z: -8, rotY: Math.PI / 2 }), /doors open onto something/);
  assert.match(why({ x: 3, z: -26, rotY: 0 }), /dais|stands in something/);
  // The steps down from the dais count too, right to the foot of the last one.
  const { throne, dais } = planOf('castle');
  const foot = throne!.z + 2.4 + dais!.steps * 0.7;
  assert.match(why({ x: 0, z: foot + LIFT.depth / 2 - 0.3, rotY: 0 }), /dais/);
  assert.equal(why({ x: 0, z: foot + LIFT.depth / 2 + 0.1, rotY: 0 }).includes('dais'), false);
  assert.match(why({ x: 0, z: 26.5, rotY: Math.PI }), /in the way of the door/);
  assert.match(why({ x: 10.8, z: -6.2, rotY: -Math.PI / 2 }, 'bunker'), /in the way of the services board|stands in something/);
  assert.match(why({ x: -13.8, z: 19.5, rotY: Math.PI / 2 }, 'station'), /up against a viewport/);
});
