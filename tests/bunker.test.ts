// The bunker (shared/maps/bunker.ts): its plan, the way round it on foot, what's on its walls, and
// what a map of your own in its style can and can't have.
import test from 'node:test';
import assert from 'node:assert/strict';
import { NavGrid, pathLength } from '../src/shared/nav.js';
import { BUILTIN_MAPS, HATCH, checkCustomMaps, planOf } from '../src/shared/maps/index.js';
import { BUNKER_PROP_KINDS, bunkerTop } from '../src/shared/maps/bunker-props.js';

test('the bunker is a map to pick, with everything the others have', () => {
  assert.deepEqual(BUILTIN_MAPS.map((m) => m.id), ['castle', 'station', 'bunker']);
  const plan = planOf('bunker');
  assert.equal(plan.style, 'bunker');
  assert.ok(plan.throne, 'a command desk to sit at');
  assert.ok(plan.herald, 'someone to hire from');
  assert.deepEqual(plan.stations.map((s) => s.station).sort(), ['issues', 'pulls', 'queue']);
  assert.equal(plan.meeting.length, planOf('castle').meeting.length, 'a seat at the meeting table for everyone a meeting takes');
  assert.ok(plan.council);
  assert.ok(plan.lineup.length >= 4, 'a line in front of the command desk');
  const kinds = (plan.config!.props ?? []).map((p) => p.kind);
  for (const kind of ['gong', 'stove', 'desk']) assert.equal(kinds.filter((k) => k === kind).length, 1, `one ${kind}`);
  for (const kind of kinds) assert.ok(kind in BUNKER_PROP_KINDS);
});

test('in the bunker everyone can walk from their seat to the blast door and the line', () => {
  const plan = planOf('bunker');
  const nav = new NavGrid(plan.bounds, plan.obstacles!);
  const clear = (way: [number, number][], what: string) => {
    for (let i = 2; i < way.length; i++) {
      const [x0, z0] = way[i - 1];
      const [x1, z1] = way[i];
      const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.2);
      for (let k = 0; k <= n; k++) {
        const x = x0 + ((x1 - x0) * k) / n;
        const z = z0 + ((z1 - z0) * k) / n;
        assert.ok(nav.walkable(x, z), `${what} walks into something at (${x.toFixed(2)}, ${z.toFixed(2)})`);
      }
    }
  };
  for (const s of [plan.door, plan.spawn, ...plan.lineup, plan.sendHome!.escort!.post]) assert.ok(nav.walkable(s.x, s.z), `(${s.x}, ${s.z}) is clear`);
  for (const d of plan.byId.values()) {
    for (const to of [plan.door, ...plan.lineup]) {
      const way = nav.wayFrom(d, [to.x, to.z]);
      clear(way, `${d.id} going`);
      assert.ok(pathLength(way) < 3 * Math.hypot(to.x - d.x, to.z - d.z) + 10, `${d.id} doesn't go the long way round`);
    }
  }
});

test('the bunker has one way in, and its boards hang clear of it, the vault, the shutters and each other', () => {
  const plan = planOf('bunker');
  assert.equal(plan.airlock, undefined);
  assert.deepEqual(plan.openings, [{ wall: 'south', kind: 'door', u: 0, y: 0, width: HATCH.width, height: HATCH.height }]);
  const boards = Object.values(plan.boards);
  const props = plan.config!.props ?? [];
  for (const b of boards) {
    assert.ok(Math.abs(Math.abs(b.x) - plan.bounds.maxX) < 0.2, `${b.label} is on a side wall`);
    // Its frame and the plate over it end below where the vault starts to curve in.
    assert.ok(b.y + b.height / 2 + 0.6 < plan.height - 0.95, `${b.label} is under the vault`);
    for (const o of boards) if (o !== b && o.x === b.x) assert.ok(Math.abs(o.z - b.z) > (o.width + b.width) / 2 + 0.6, `${b.label} is clear of ${o.label}`);
    for (const p of props) {
      if (p.kind === 'rib') assert.ok(Math.abs(p.z - b.z) > b.width / 2 + 0.3, `the rib at ${p.z} is clear of ${b.label}`);
      if (p.kind === 'shutter' && Math.sign(p.x) === Math.sign(b.x)) assert.ok(Math.abs(p.z - b.z) > (b.width + (p.width ?? 3)) / 2);
    }
    // Nobody at a lectern stands in front of what's on it.
    for (const s of plan.stations) if (Math.sign(s.x) === Math.sign(b.x)) assert.ok(Math.abs(s.z - b.z) > b.width / 2 + 0.3, `${s.id} is clear of ${b.label}`);
  }
  for (const p of props) assert.ok(bunkerTop(p) <= plan.height, `${p.kind} fits under the ceiling`);
});

test('a worker sent home from the bunker is walked out past the blast door, and not kept', () => {
  const send = planOf('bunker').sendHome!;
  assert.ok(send.escort);
  assert.ok(!send.keeps);
  assert.deepEqual(send.steps.find((s) => s.do === 'walk'), { do: 'walk', to: 'door' });
  assert.ok(send.steps.some((s) => s.do === 'leave'));
});

test('a bunker of your own changes only what it gives, and says why when it can’t be built', () => {
  const mine = (id: string, more: object) => ({ file: `${id}.json`, json: { id, name: id, extends: 'bunker', ...more } });
  const checked = checkCustomMaps([
    mine('blue', { palette: { concrete: '#8a94a0', hazard: '#ff7a1a' }, props: [{ kind: 'neon', x: 0, z: 24.9, y: 4.4, rotY: 3.1416, text: 'BASE' }] }),
    mine('long', { props: [{ kind: 'sign', x: 0, z: 24.9, text: 'x'.repeat(61) }] }),
    mine('barrel', { props: [{ kind: 'barrel', x: 0, z: 0 }] }),
    mine('tall', { props: [{ kind: 'shutter', x: 11.9, z: 4, height: 5.5 }] }),
    mine('dug', { dungeon: { x: 0, z: 0, width: 10, length: 10, depth: 4, stairs: { x: 0, z: -4 }, cells: [{ x: 0, z: 4, rotY: 3.1416, width: 4, depth: 3 }] } }),
    mine('space', { airlock: { x: 12, z: 14 } }),
    mine('quiet', { sendHome: null }),
  ]);
  const why = Object.fromEntries(checked.map((m) => [m.file, m.error ?? '']));
  assert.equal(why['blue.json'], '');
  assert.deepEqual(planOf('blue', checked).desks, planOf('bunker').desks);
  assert.match(why['long.json'], /text should be up to 60 letters/);
  assert.match(why['barrel.json'], /a "barrel", which isn’t a kind of prop a bunker-style map has \(rib, lamp/);
  assert.match(why['tall.json'], /reaches 5\.8 m up/);
  assert.match(why['dug.json'], /a bunker-style map has no dungeon/);
  assert.match(why['space.json'], /only a station-style map has an airlock/);
  assert.equal(why['quiet.json'], '');
});
