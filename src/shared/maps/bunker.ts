import type { MapConfig, PropConfig } from './types.js';

/*
 * The bunker: a concrete command post deep underground, after the bunker look in Panzerplatte's fork
 * of the office (github.com/Panzerplatte/agent-office). A low vault on steel ribs, pipes, a cable
 * tray and a duct along it, caged lamps, warning stripes round the walls, and one way in: a blast
 * door that goes up into the wall. At the far end, on a step up, is the command desk, where you sit;
 * the workers sit at the long workbenches down both sides, and fall in before the desk when they're
 * done or need you. The Duty Officer beside it sends for a new one. The boards hang on the side walls
 * with a board agent at a lectern by each, and the war room's map table is where meetings are held.
 *
 * It's all data, like the castle (./castle.ts): moving something is changing a number here, or a
 * map of your own that `extends: 'bunker'` in the office's .agent-office/maps/ (docs/maps.md).
 *
 * The hall runs from the command desk (-z) to the blast door (+z); x is across it, west (-x) to east.
 */

const W = 24;
const L = 50;
/** Low: the castle's hall is 13 m high, the station's deck 7.6 m. */
const H = 5.6;
/** Just off the inside of each side wall. */
const WALL_X = W / 2 - 0.08;
const END_Z = L / 2 - 0.08;
/** The workbenches' rows, either side of the middle of the hall, and where each one's middle is. */
const BENCH_X = 5.6;
const BENCHES_Z = [-6, 7];
/** Where the boards hang along the side walls, and how far along from its board's middle each lectern stands, clear of what's on it. */
const BOARDS_Z = [-13.5, -6.2];
const LECTERN_Z = 3.2;
const THRONE_Z = -20.6;
/** The freight lift, against the east wall, where the way across between the workbenches and the war room comes out. */
const LIFT_Z = 13.3;
const facing = (side: number) => (side < 0 ? Math.PI / 2 : -Math.PI / 2);

const props: PropConfig[] = [
  // The vault's ribs, clear of the boards.
  ...[-22.5, -17, -9.85, -2, 4.5, 11, 17.5, 23].map((z) => ({ kind: 'rib', x: 0, z })),
  // Along the ceiling: pipes, a cable tray and the duct.
  { kind: 'pipes', x: -8.4, z: 0, y: H - 0.5, length: L - 0.4 },
  { kind: 'tray', x: -3.4, z: 0, y: H - 0.55, length: L - 0.4 },
  { kind: 'duct', x: 8.6, z: 0, y: H - 0.6, length: L - 0.4 },
  { kind: 'fan', x: -7.6, z: -END_Z, y: 3.6, rotY: 0 },
  { kind: 'fan', x: 7.6, z: -END_Z, y: 3.6, rotY: 0 },
  // Caged lamps over the workbenches, the desk, the war room and the door (which light the room), and down the middle.
  ...BENCHES_Z.flatMap((z) => [-1, 1].map((side) => ({ kind: 'lamp', x: side * BENCH_X, z, y: 3.85, light: true }))),
  { kind: 'lamp', x: 0, z: -18.4, y: 4, light: true },
  { kind: 'lamp', x: 6.6, z: 17.4, y: 3.7, light: true },
  { kind: 'lamp', x: 2.2, z: 20.5, y: 3.9, light: true },
  { kind: 'lamp', x: -2.2, z: 20.5, y: 3.9 },
  { kind: 'lamp', x: -8.6, z: 15.5, y: 3.8, light: true },
  ...BENCHES_Z.flatMap((z) => [-3.4, 3.4].flatMap((d) => [-1, 1].map((side) => ({ kind: 'lamp', x: side * BENCH_X, z: z + d, y: 3.85 })))),
  // (either side of it, so the sign over the door shows all the way from the desk)
  ...[-10.5, 0.5, 12.5].flatMap((z) => [-2, 2].map((x) => ({ kind: 'lamp', x, z, y: 4 }))),
  // Fluorescent light by the boards.
  ...BOARDS_Z.flatMap((z) => [-1, 1].map((side) => ({ kind: 'tube', x: side * 9.6, z, y: 4.55, length: 2.4 }))),
  // Painted on the floor: the way down the middle, and keep clear of the door.
  ...[-1, 1].map((side) => ({ kind: 'line', x: side * 2.3, z: 1.6, length: 36 })),
  { kind: 'hazard', x: 0, z: 23.1, width: 3.6, length: 0.7 },
  { kind: 'hazard', x: 0, z: -16.95, width: 4.4, length: 0.35 },
  // The command desk, in front of your chair; the plan of operations behind it.
  { kind: 'desk', x: 0, z: THRONE_Z + 1.98 },
  { kind: 'map', x: 0, z: -END_Z, y: 2.95, width: 4.6, height: 2.2, rotY: 0 },
  { kind: 'radio', x: -4.4, z: -23.6, rotY: 0.3 },
  { kind: 'tins', x: 4.6, z: -23.9, rotY: -0.3 },
  // Over the door, and beside it.
  { kind: 'neon', x: 0, z: END_Z, y: 4.45, rotY: Math.PI },
  { kind: 'sign', x: -3, z: END_Z, y: 2, rotY: Math.PI, text: 'AUTHORIZED/PERSONNEL/ONLY' },
  { kind: 'extinguisher', x: -3, z: 24.5, rotY: Math.PI },
  // A checkpoint inside the door.
  { kind: 'sandbags', x: -3.9, z: 20.3, width: 2.2, rotY: Math.PI },
  { kind: 'sandbags', x: 3.7, z: 20.3, width: 1.8, rotY: Math.PI },
  // Stores: roller shutters along the east wall (the freight lift's past the last), crates and drums by the door.
  ...[1.6, 6.2, 10.3].map((z) => ({ kind: 'shutter', x: WALL_X, z, y: 0, width: 3, height: 2.6, rotY: -Math.PI / 2 })),
  { kind: 'crates', x: -6.6, z: 24.4, rotY: Math.PI },
  { kind: 'crates', x: -11.4, z: 21.4, rotY: Math.PI / 2 },
  { kind: 'drum', x: -8.6, z: 24.5, color: '#2f6690' },
  { kind: 'drum', x: -9.3, z: 24.3, color: '#56643a' },
  { kind: 'drum', x: 11.5, z: 24.5, color: '#56643a' },
  { kind: 'drum', x: 10.8, z: 24.5, color: '#a3392b' },
  { kind: 'jerrycans', x: 11.5, z: 23.6, rotY: -Math.PI / 2 },
  // The workshop, the camp stove, and sandbags stacked along the west wall between them.
  { kind: 'workbench', x: -W / 2 + 0.48, z: 4.4, rotY: Math.PI / 2 },
  { kind: 'sandbags', x: -W / 2 + 0.24, z: 9.4, width: 4.4, height: 0.8, rotY: Math.PI / 2 },
  { kind: 'stove', x: -W / 2 + 0.42, z: 15.5, rotY: Math.PI / 2 },
  { kind: 'jerrycans', x: -11.6, z: 13.6, rotY: Math.PI / 2 },
  // The war room's own map on the wall by its table.
  { kind: 'map', x: WALL_X, z: 17.4, y: 2.7, width: 3.6, height: 2, rotY: -Math.PI / 2 },
  { kind: 'tins', x: 11.6, z: 15.1, rotY: -Math.PI / 2 },
  // The merge gong, west of the desk.
  { kind: 'gong', x: -8.2, z: -19.2, rotY: Math.PI / 2 },
  // Stripes in front of the freight lift's doors.
  { kind: 'hazard', x: W / 2 - 2.4 - 0.45, z: LIFT_Z, width: 2.4, length: 0.5, rotY: -Math.PI / 2 },
];

export const BUNKER: MapConfig = {
  id: 'bunker',
  name: 'Bunker',
  icon: '🪖',
  description:
    'A concrete command bunker deep underground, one blast door the only way in. Workers sit at the long workbenches under the caged lamps and fall in before your command desk when they’re done or need you. Speak to the Duty Officer to send for a new one; send one home, and the Sentry marches it out past the blast door.',
  style: 'bunker',
  hall: { width: W, length: L, height: H },
  spawn: { x: -3.4, z: -15.6, rotY: Math.PI },
  door: { x: 0, z: L / 2 - 1.4 },
  throne: { x: 0, z: THRONE_Z, rotY: 0, dais: { width: 12, depth: 6.8, height: 0.4, steps: 1 }, label: '🪖 Command desk' },
  herald: { x: 2.7, z: -19.3, rotY: -0.35, name: 'Duty Officer', says: 'Speak to me to send for a new worker', ask: 'What are their orders, Commander?', button: 'Send for them 🪖' },
  lineup: { x: 0, z: -16.2, rotY: Math.PI, step: [0, 1.3], count: 8 },
  tables: [
    { name: 'North-west workbench', x: -BENCH_X, z: BENCHES_Z[0], length: 10, seats: 4 },
    { name: 'North-east workbench', x: BENCH_X, z: BENCHES_Z[0], length: 10, seats: 4 },
    { name: 'South-west workbench', x: -BENCH_X, z: BENCHES_Z[1], length: 10, seats: 4 },
    { name: 'South-east workbench', x: BENCH_X, z: BENCHES_Z[1], length: 10, seats: 4 },
  ],
  stations: {
    issues: { x: -10.4, z: BOARDS_Z[0] + LECTERN_Z, rotY: -Math.PI / 2 },
    queue: { x: -10.4, z: BOARDS_Z[1] + LECTERN_Z, rotY: -Math.PI / 2 },
    pulls: { x: 10.4, z: BOARDS_Z[0] + LECTERN_Z, rotY: Math.PI / 2 },
  },
  // The war room's map table, by the door on the east side.
  council: { x: 6.6, z: 17.4, rotY: Math.PI },
  boards: {
    issues: { x: -WALL_X, y: 2.7, z: BOARDS_Z[0], rotY: Math.PI / 2, width: 4.2, height: 2.45, label: '📻 Field reports' },
    queue: { x: -WALL_X, y: 2.7, z: BOARDS_Z[1], rotY: Math.PI / 2, width: 4.2, height: 2.45, label: '📋 Standing orders' },
    pulls: { x: WALL_X, y: 2.7, z: BOARDS_Z[0], rotY: -Math.PI / 2, width: 4.2, height: 2.45, label: '🔀 Awaiting clearance' },
    services: { x: WALL_X, y: 2.7, z: BOARDS_Z[1], rotY: -Math.PI / 2, width: 4.2, height: 2.45, label: '🌐 Generators' },
  },
  props,
  agents: { outfit: 'none', ageMinutes: 0 },
  palette: { concrete: '#a9acab', floor: '#94979a', steel: '#6b737d', wood: '#9a6b43', hazard: '#f2b51d' },
  elevator: { x: W / 2 - 1.2, z: LIFT_Z, rotY: -Math.PI / 2, label: '🛗 Freight lift' },
  // Sent home, a worker's marched out past the blast door by the Sentry, and that's the last of it.
  sendHome: {
    escort: { name: 'Sentry', post: { x: 2.9, z: 23, rotY: Math.PI }, color: '#56643a' },
    steps: [
      { do: 'fetch' },
      { do: 'say', who: 'escort', text: ['Your watch is over. Come with me.', 'Pack your kit. You’re relieved.', 'Orders from the desk: you’re going topside.', 'On your feet. Surface detail.'] },
      { do: 'pack' },
      { do: 'say', text: ['😨 Topside? Now?', '😰 But my pull request…', '😭 I was nearly done!', '🥺 Just one more commit!', '🫡 It was an honor.', '😎 I’ll need sunglasses…'] },
      { do: 'walk', to: 'door' },
      { do: 'say', who: 'escort', text: ['🫡 Dismissed.', '🚪 Mind the door. It’s four tons.', '☀️ Say hello to the sun.', '👋 Should have shipped it.'] },
      { do: 'leave' },
      { do: 'return' },
    ],
  },
};
