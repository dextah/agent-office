import type { SeatDef } from '../layout.js';
import type { Rect } from '../nav.js';
import { boxFootprint } from './props.js';
import type { MapPlan } from './types.js';

/** How far a dais runs in front of its throne, and how deep each step down from it is, as every style's builder makes them. */
const FRONT = 2.4;
const STEP = 0.7;

/** The floor the throne's dais takes, its steps too. */
export function daisRect(t: SeatDef, d: NonNullable<MapPlan['dais']>): Rect {
  const front = FRONT + d.steps * STEP;
  const back = FRONT - d.depth;
  const mid = (front + back) / 2;
  return boxFootprint(t.x + Math.sin(t.rotY) * mid, t.z + Math.cos(t.rotY) * mid, d.width, front - back, t.rotY);
}
