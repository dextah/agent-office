import { DESK_BY_ID, FLOOR, KIOSK, type DeskDef } from '../shared/layout.js';
import { lineFor } from '../shared/lineup.js';
import { boxFootprint } from '../shared/maps/props.js';
import type { MapPlan } from '../shared/maps/index.js';
import { NavGrid, deskPoint, officeNav, type Pt } from '../shared/nav.js';
import type { WorkerInfo } from '../shared/protocol.js';

/*
 * Where a floor's pet goes about its day (see dog.ts), on whichever map the building's on: the way
 * round the furniture, where it lies down, and where it naps by a worker or calls at one. The office's
 * is laid out by hand; any other map's is worked out from its plan, so a map of your own needs nothing
 * more in its file.
 */

/** Somewhere to be, and which way to face there. */
export interface Stop {
  at: Pt;
  face: number;
}

export interface Ground {
  nav(): NavGrid;
  /** The floor it wanders about in. */
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  /** Where it lies down, and which way it faces there (more or less). Never empty. */
  rests: Stop[];
  /** Where it is when it's first put here. */
  home(): Stop;
  seat(deskId: string): DeskDef | undefined;
  /** Whether someone with their feet at `y` is on the floor it lives on (not upstairs, nor under it). */
  level(y: number, up: number): boolean;
  /** Curled up by a worker at `desk`, on its `side` (-1 or 1): `under` is where, when that's in under the desk from `at`. */
  nap(desk: DeskDef, side: number): Stop & { under?: Pt };
  /** Where a worker waiting on someone is: its seat, or a spot in the line. It changes when the worker's place does. */
  place(w: WorkerInfo, workers: () => WorkerInfo[]): string;
  /** Beside worker `w` at that place, facing it. */
  call(desk: DeskDef, side: number, place: string, from: Pt): Stop;
}

const pick = <T>(xs: readonly T[]): T => xs[Math.floor(Math.random() * xs.length)];
const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const toward = (from: Pt, to: Pt) => Math.atan2(to[0] - from[0], to[1] - from[1]);

const SEAT = 'seat';

// ---- The office ---------------------------------------------------------------------------------

/** Spots on the lounge rug, by the TV. */
const LOUNGE: Pt[] = [
  [16, 1.6],
  [16, -1.5],
  [14.8, 1.9],
  [11.8, 2.4],
  [11.8, -2.6],
  [14.6, -1.3],
];

/** The office, its back office built out `wing` rows (see WING). */
export function officeGround(wing: () => number): Ground {
  const nav = () => officeNav(wing());
  // Settles down facing the TV.
  const rests = LOUNGE.map((at) => ({ at, face: Math.PI / 2 }));
  return {
    nav,
    bounds: FLOOR,
    rests,
    home: () => pick(rests),
    seat: (id) => DESK_BY_ID.get(id),
    level: (y, up) => y <= up,
    nap(desk, side) {
      // A bean bag has no desk to get under, so it curls up beside it, on whichever side has room.
      if (desk.beanbag && !nav().walkable(...deskPoint(desk, side * 1.05, 0.1))) side = -side;
      return {
        at: desk.beanbag ? deskPoint(desk, side * 1.3, 1.2) : deskPoint(desk, side * 0.8, 1.3),
        under: desk.beanbag ? deskPoint(desk, side * 1.05, 0.1) : deskPoint(desk, side * 0.45, 0.15),
        // Head out toward the chair.
        face: desk.rotY,
      };
    },
    place: () => SEAT,
    call(desk, side) {
      // At a board agent, out in front of its kiosk, looking up at the agent behind it.
      const at = desk.station ? deskPoint(desk, side * 0.6, -1.1) : deskPoint(desk, side * 0.75, 1.45);
      return { at, face: toward(at, deskPoint(desk, 0, desk.station ? KIOSK.stand : 0.9)) };
    },
  };
}

// ---- A map of its own -----------------------------------------------------------------------------

/** How far a dais runs in front of its throne, and how deep each step down from it is, as every style's builder makes them. */
const DAIS_FRONT = 2.4;
const DAIS_STEP = 0.7;
/** How much floor someone standing about takes: in line, or the escort at its post. */
const STANDING = 0.35;
/** How far to the side of a worker in line it stands. */
const BESIDE = 0.95;
/** How many places to lie down it has, and how far they keep from anything it could lie into and from where people come and go. */
const RESTS = 6;
const ROOM = 0.8;
const AWAY = 2;

/** Each plan's ground, made the first time a pet's on it (every floor's is on the same map). */
const grounds = new WeakMap<MapPlan, Ground>();

export function mapGround(plan: MapPlan): Ground {
  let g = grounds.get(plan);
  if (!g) grounds.set(plan, (g = makeGround(plan)));
  return g;
}

/**
 * The hall's floor for a pet: round everything workers walk round, and besides, off the dais and its
 * steps (it keeps to the floor), and round whoever stands in the line or on watch. Only what's all one
 * stretch of floor counts, so it's never sent anywhere it can't walk to. The dungeon's stairs are
 * railed off already.
 */
function petNav(plan: MapPlan): NavGrid {
  const rects = [...(plan.obstacles?.rects ?? [])];
  const circles = [...(plan.obstacles?.circles ?? [])];
  const { throne: t, dais: d } = plan;
  if (t && d && d.height > 0) {
    const front = DAIS_FRONT + d.steps * DAIS_STEP;
    const back = DAIS_FRONT - d.depth;
    const mid = (front + back) / 2;
    rects.push(boxFootprint(t.x + Math.sin(t.rotY) * mid, t.z + Math.cos(t.rotY) * mid, d.width, front - back, t.rotY));
  }
  for (const s of plan.lineup) circles.push([s.x, s.z, STANDING]);
  const post = plan.sendHome?.escort?.post;
  if (post && !post.below) circles.push([post.x, post.z, STANDING]);
  return new NavGrid(plan.bounds, { rects, circles }).inOnePiece();
}

/** Places to lie down, about the hall: the first near where people arrive, each next one as far as can be from the rest. */
function restsOn(plan: MapPlan, nav: NavGrid): Stop[] {
  const { minX, maxX, minZ, maxZ } = plan.bounds;
  const spawn: Pt = [plan.spawn.x, plan.spawn.z];
  const busy: Pt[] = [spawn, [plan.door.x, plan.door.z], ...plan.stations.map((s): Pt => [s.x, s.z])];
  if (plan.herald) busy.push([plan.herald.x, plan.herald.z]);
  if (plan.airlock) busy.push(plan.airlock.front);
  if (plan.dungeon) busy.push(plan.dungeon.stairs.top);
  const open: Pt[] = [];
  const roomy: Pt[] = [];
  for (let x = minX + 0.5; x < maxX; x++) {
    for (let z = minZ + 0.5; z < maxZ; z++) {
      if (!nav.walkable(x, z)) continue;
      open.push([x, z]);
      const clear = [0, 1, 2, 3, 4, 5, 6, 7].every((i) => nav.walkable(x + Math.sin((i * Math.PI) / 4) * ROOM, z + Math.cos((i * Math.PI) / 4) * ROOM));
      if (clear && busy.every((p) => dist(p, [x, z]) > AWAY)) roomy.push([x, z]);
    }
  }
  // In a hall so full there's hardly room to lie down, anywhere it can stand will do.
  const from = roomy.length > 1 ? roomy : open.length ? open : [nav.nearestWalkable(spawn)];
  const out: Pt[] = [from.reduce((a, b) => (dist(b, spawn) < dist(a, spawn) ? b : a))];
  const gap = (p: Pt) => Math.min(...out.map((q) => dist(p, q)));
  while (out.length < Math.min(RESTS, from.length)) out.push(from.reduce((a, b) => (gap(b) > gap(a) ? b : a)));
  // Facing into the hall.
  const middle: Pt = [(minX + maxX) / 2, (minZ + maxZ) / 2];
  return out.map((at) => ({ at, face: toward(at, middle) }));
}

function makeGround(plan: MapPlan): Ground {
  const nav = petNav(plan);
  const rests = restsOn(plan, nav);
  return {
    nav: () => nav,
    bounds: plan.bounds,
    rests,
    home: () => rests[0],
    seat: (id) => plan.byId.get(id),
    level: (y, up) => y <= up && y > -0.5,
    // The tables have a bench all the way along, so there's no way in under one: on the floor behind the
    // worker (or its chair, at the meeting table), lying along the bench.
    nap: (desk, side) => ({ at: nav.nearestWalkable(deskPoint(desk, side * 0.35, 1.6)), face: desk.rotY + (side * Math.PI) / 2 }),
    place(w, workers) {
      const i = lineFor(plan, workers()).findIndex((x) => x.id === w.id);
      return i >= 0 && i < plan.lineup.length ? String(i) : SEAT;
    },
    call(desk, side, place, from) {
      const spot = place === SEAT ? undefined : plan.lineup[Number(place)];
      if (!spot) {
        // Behind it, or out in front of a board agent's lectern.
        const at = nav.nearestWalkable(desk.station ? deskPoint(desk, side * 0.5, -1.1) : deskPoint(desk, side * 0.35, 1.7));
        return { at, face: toward(at, deskPoint(desk, 0, desk.station ? 0.55 : 0.85)) };
      }
      // Beside it in the line, on the side it comes from. One at the front may stand on the dais, or its
      // steps: then as near as the floor gets.
      const it: Pt = [spot.x, spot.z];
      const [a, b] = [-1, 1].map((s) => nav.nearestWalkable([spot.x + Math.cos(spot.rotY) * s * BESIDE, spot.z - Math.sin(spot.rotY) * s * BESIDE]));
      const off = dist(a, it) - dist(b, it);
      const at = Math.abs(off) > 0.6 ? (off < 0 ? a : b) : dist(a, from) <= dist(b, from) ? a : b;
      return { at, face: toward(at, it) };
    },
  };
}
