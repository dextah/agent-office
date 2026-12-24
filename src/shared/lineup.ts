// Who's waiting on someone, in order, and which of them are up out of their seats for it: on a map with a
// line (see MapPlan.lineup) they stand in it. The page walks them there (client/world/court.ts) and the
// office works out the same line, so the pet calls at the spot a worker stands in (server/dog-ground.ts).

import type { MapPlan } from './maps/index.js';
import type { WorkerInfo } from './protocol.js';

export type Waiting = WorkerInfo & { status: 'needs_input' | 'done' };

/** Waiting on a person: needs input, or finished its turn and nobody has looked yet. */
export function waitingOnSomeone(w: WorkerInfo): w is Waiting {
  return w.status === 'needs_input' || (w.status === 'done' && !w.acked);
}

/** Since when it's been waiting (an office from before waitingSince had only the hire time). */
export function since(w: WorkerInfo): number {
  return w.waitingSince ?? w.createdAt;
}

/** The ones stopped on a question or a permission come first: they can't go on until someone answers. */
const blocked = (w: WorkerInfo) => (w.status === 'needs_input' ? 0 : 1);

/** Workers waiting on someone: the ones that need you, then the ones that are done, whoever has waited longest first. */
export function waitingInOrder(workers: Iterable<WorkerInfo>): Waiting[] {
  return [...workers].filter(waitingOnSomeone).sort((a, b) => blocked(a) - blocked(b) || since(a) - since(b) || a.createdAt - b.createdAt || a.id.localeCompare(b.id));
}

/** A worker that sits at the tables (not a board agent or at the meeting table): it gets up and lines up for the throne. */
export function linesUp(plan: MapPlan, w: WorkerInfo): boolean {
  const d = plan.byId.get(w.deskId);
  return w.kind === 'agent' && !!d && !d.station && !d.room && !w.meeting;
}

/** Everyone waiting who'd line up on `plan`, first in line first. There's only room for as many as it has spots: the rest wait in their seats. */
export function lineFor(plan: MapPlan, workers: Iterable<WorkerInfo>): Waiting[] {
  return waitingInOrder(workers).filter((w) => linesUp(plan, w));
}
