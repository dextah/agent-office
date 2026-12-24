import type { Bounds, Circle, Pt, Rect } from '../nav.js';
import type { SeatDef } from '../layout.js';
import { MapError, isObj, num } from './check.js';
import { overlaps, quarter } from './dungeon.js';
import { boxFootprint } from './props.js';
import { BOARD_KEYS, type BoardDef, type BoardKey, type ElevatorConfig, type ElevatorPlan, type MapConfig, type MapPlan, type WallOpening } from './types.js';

/*
 * A map's elevator (MapConfig.elevator): a shaft standing in the hall, usually with its back to a
 * wall, with a car to step into and doors that open into the room. Walk up to it, press E, and it
 * takes you to the same elevator on another floor, as the office's does (core/travel.ts). How it
 * looks is each style's own: world/castle/, station/ and bunker/, each in its elevator.ts.
 *
 * In its own frame +z is out through its doors and x runs across them, from the middle of the shaft.
 */

/** The shaft: across, front to back and high, how thick its walls are, and its doorway. */
export const LIFT = { width: 2.6, depth: 2.4, height: 3.4, wall: 0.14, doorWidth: 1.4, doorHeight: 2.3 } as const;
/** How far out from its doors has to be clear, so there's room to walk up to it and out of it. */
const APPROACH = 1.4;
/** How far either side of the door, and out from a board, it has to keep. */
const DOOR_ROOM = 2;
const BOARD_ROOM = 1.2;

type At = Pick<ElevatorPlan, 'x' | 'z' | 'rotY'>;

/** The floor under `x0`–`x1`, `z0`–`z1` in the elevator's own frame. */
export function liftRect(e: At, x0: number, x1: number, z0: number, z1: number): Rect {
  const [x, z] = out(e, (x0 + x1) / 2, (z0 + z1) / 2);
  return boxFootprint(x, z, x1 - x0, z1 - z0, e.rotY);
}

/** Where (x, z) in the elevator's own frame is in the hall. */
function out(e: At, x: number, z: number): Pt {
  const [c, s] = [Math.cos(e.rotY), Math.sin(e.rotY)];
  return [e.x + x * c + z * s, e.z - x * s + z * c];
}

/** Whether (x, z) is in its car, behind the doors. */
export function inLift(e: At, x: number, z: number): boolean {
  const { width, depth, wall } = LIFT;
  const [x0, x1, z0, z1] = liftRect(e, -width / 2 + wall, width / 2 - wall, -depth / 2 + wall, depth / 2 - wall);
  return x > x0 && x < x1 && z > z0 && z < z1;
}

/** The hall as it is before the elevator goes in. */
export interface Hall {
  bounds: Bounds;
  rects: readonly Rect[];
  circles: readonly Circle[];
  boards: Record<BoardKey, BoardDef>;
  door: Pick<MapPlan['door'], 'x' | 'z'>;
  throne?: SeatDef;
  dais?: MapPlan['dais'];
  openings?: readonly WallOpening[];
}

/** The floor the throne's dais takes, its steps too. */
function daisRect(t: SeatDef, d: NonNullable<MapPlan['dais']>): Rect {
  const front = 2.4 + d.steps * 0.45;
  const back = d.depth - 2.4;
  const mid = (front - back) / 2;
  return boxFootprint(t.x + Math.sin(t.rotY) * mid, t.z + Math.cos(t.rotY) * mid, d.width, front + back, t.rotY);
}

/** Checks a map's elevator fits in its hall, clear of everything else, and works out where its car and its doors are. */
export function checkElevator(input: unknown, hall: Hall): ElevatorPlan {
  if (!isObj(input)) throw new MapError('elevator should be { x, z, rotY }: the middle of its shaft, and the way its doors face');
  const c = input as unknown as ElevatorConfig;
  const at = { x: num(c.x, 'elevator.x'), z: num(c.z, 'elevator.z'), rotY: quarter(num(c.rotY ?? 0, 'elevator.rotY'), 'elevator.rotY') };
  if (c.label !== undefined && (typeof c.label !== 'string' || c.label.length > 40)) throw new MapError('elevator.label should be up to 40 letters');
  const { width, depth, doorWidth } = LIFT;
  const b = hall.bounds;
  const inside = ([x0, x1, z0, z1]: Rect) => x0 >= b.minX - 1e-6 && x1 <= b.maxX + 1e-6 && z0 >= b.minZ - 1e-6 && z1 <= b.maxZ + 1e-6;
  const rect = liftRect(at, -width / 2, width / 2, -depth / 2, depth / 2);
  if (!inside(rect)) throw new MapError(`elevator (${at.x.toFixed(1)}, ${at.z.toFixed(1)}) doesn’t fit in the hall: its shaft is ${width} m across and ${depth} m deep`);
  const approach = liftRect(at, -doorWidth / 2, doorWidth / 2, depth / 2, depth / 2 + APPROACH);
  if (!inside(approach)) throw new MapError(`elevator’s doors open onto a wall: turn it round (rotY), or leave ${APPROACH} m in front of them`);
  const hits = (r: Rect) =>
    hall.rects.some((o) => overlaps(r, o)) || hall.circles.some(([x, z, rad]) => Math.hypot(x - Math.max(r[0], Math.min(r[1], x)), z - Math.max(r[2], Math.min(r[3], z))) < rad - 0.02);
  if (hits(rect)) throw new MapError('elevator stands in something in the hall (a table, a bench, a pillar or the like): move it, or that');
  if (hits(approach)) throw new MapError(`elevator’s doors open onto something in the hall: leave ${APPROACH} m clear in front of them`);
  if (hall.throne && hall.dais && [rect, approach].some((r) => overlaps(r, daisRect(hall.throne!, hall.dais!)))) throw new MapError('elevator stands on the throne’s dais: move it off');
  if (overlaps(rect, boxFootprint(hall.door.x, hall.door.z, DOOR_ROOM * 2, DOOR_ROOM * 2))) throw new MapError('elevator is in the way of the door');
  for (const k of BOARD_KEYS) {
    const o = hall.boards[k];
    if (overlaps(rect, boxFootprint(o.x, o.z, o.width, BOARD_ROOM * 2, o.rotY))) throw new MapError(`elevator is in the way of the ${k} board`);
  }
  for (const o of hall.openings ?? []) {
    const [u0, u1] = [o.u - o.width / 2, o.u + o.width / 2];
    const near = 0.6;
    const strip: Rect = o.wall === 'west' ? [b.minX, b.minX + near, u0, u1] : o.wall === 'east' ? [b.maxX - near, b.maxX, u0, u1] : o.wall === 'north' ? [u0, u1, b.minZ, b.minZ + near] : [u0, u1, b.maxZ - near, b.maxZ];
    if (overlaps(rect, strip)) throw new MapError(`elevator is up against ${o.kind === 'viewport' ? 'a viewport' : o.kind === 'airlock' ? 'the airlock' : 'the way in'}: move it along the wall`);
  }
  return { ...at, label: c.label?.trim() || '🛗 Elevator', rect, car: out(at, 0, 0), front: out(at, 0, depth / 2 + APPROACH / 2) };
}

/** Whether a custom map says itself what its elevator is, or a custom map it extends does (`custom` finds those by id), rather than having a built-in one's. */
export function givesElevator(config: MapConfig, custom: (id: string) => MapConfig | undefined): boolean {
  for (let c: MapConfig | undefined = config; c; c = c.extends ? custom(c.extends) : undefined) if (c.elevator !== undefined) return true;
  return false;
}
