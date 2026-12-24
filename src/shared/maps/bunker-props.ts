import type { Circle, Rect } from '../nav.js';
import { PROP_SIZE, boxFootprint } from './props.js';
import type { PropConfig } from './types.js';

/*
 * The pieces a bunker-style map can put up (MapConfig.props), and how much floor each takes, as
 * ./props.ts has the castle's. How each one looks is the bunker builder's (world/bunker/).
 */

export const BUNKER_PROP_KINDS = {
  /** A steel rib across the hall at `z`, up round the vault from one long wall to the other. */
  rib: 'A steel rib holding the vault up',
  /** A bulb in a wire cage, hanging from the ceiling at `y`. */
  lamp: 'A caged lamp hanging from the ceiling',
  /** A pair of fluorescent tubes, `length` long, hanging at `y`. */
  tube: 'A fluorescent light',
  /** Two pipes side by side under the ceiling at `y`, `length` along `rotY`. */
  pipes: 'Pipes along the ceiling',
  /** A tray of cables hung from the ceiling at `y`, `length` along `rotY`. */
  tray: 'A cable tray along the ceiling',
  /** A ventilation duct under the ceiling, its middle at `y`, `length` along `rotY`. */
  duct: 'A ventilation duct along the ceiling',
  /** A fan turning in a wall at `y`, facing `rotY`. */
  fan: 'A ventilation fan in a wall',
  /** A steel shutter rolled down on a wall, from `y` up, `width` by `height`, facing `rotY`. */
  shutter: 'A rolled-down steel shutter on a wall',
  /** A line painted on the floor, `length` along `rotY`, in `color` (12 cm wide unless `width` says). */
  line: 'A line painted on the floor',
  /** Warning stripes painted on the floor, `width` by `length` along `rotY`. */
  hazard: 'Warning stripes on the floor',
  /** A neon sign on a wall, its middle at `y`, saying `text`. */
  neon: 'A neon sign on a wall',
  /** A plan of operations in a frame on a wall, its middle at `y`, `width` by `height`. */
  map: 'A big map on a wall',
  /** A yellow warning sign on a wall, its middle at `y`, saying `text` (a "/" starts a new line). */
  sign: 'A warning sign on a wall',
  /** A wall of sandbags, `width` long, `height` high. */
  sandbags: 'A wall of sandbags',
  /** Wooden supply crates, stacked. */
  crates: 'Wooden supply crates',
  /** An oil drum, in `color`. */
  drum: 'An oil drum',
  /** A pair of jerrycans. */
  jerrycans: 'Jerrycans',
  /** A stack of olive steel tins. */
  tins: 'A stack of steel tins',
  /** A fire extinguisher on its stand. */
  extinguisher: 'A fire point',
  /** A workbench against a wall, a board of tools over it. */
  workbench: 'A workbench and its tools',
  /** A field radio on a crate. */
  radio: 'A field radio on a crate',
  /** The gong a merged pull request rings (one per map). */
  gong: 'The merge gong',
  /** A camp stove on a counter: a mug from its pot perks you up, like the office's coffee. */
  stove: 'A camp stove with a pot on (the coffee)',
  /** An officer's steel desk, `width` wide, its sitter behind it (away from `rotY`). */
  desk: 'An officer’s steel desk',
  /** A workbench with nothing to sit at, `width` by `length`. */
  table: 'A table without seats',
} as const;
export type BunkerPropKind = keyof typeof BUNKER_PROP_KINDS;

/** The size of a desk, a crate stack and the rest, before `scale`. */
export const BUNKER_SIZE = {
  sandbags: { width: 2.4, depth: 0.45, height: 0.6 },
  crates: { width: 1.75, depth: 0.8 },
  drum: 0.31,
  jerrycans: { width: 0.5, depth: 0.5 },
  tins: 0.32,
  extinguisher: 0.32,
  workbench: { width: 1.9, depth: 0.95 },
  radio: { width: 0.75, depth: 0.7 },
  stove: { width: 2.4, depth: 0.8 },
  desk: { width: 3, depth: 0.75 },
  neon: { width: 3.4, height: 1 },
  map: { width: 2.6, height: 1.5 },
  sign: { width: 0.9, height: 0.68 },
  shutter: { width: 3, height: 2.6 },
  fan: 0.5,
} as const;

/** How much floor a bunker's prop takes: a box, a circle, or none (it's on a wall, painted on the floor or up by the ceiling). */
export function bunkerFootprint(p: PropConfig): { rect?: Rect; circle?: Circle } | null {
  const s = p.scale ?? 1;
  const r = p.rotY ?? 0;
  const S = BUNKER_SIZE;
  const block = (size: { width: number; depth: number }) => ({ rect: boxFootprint(p.x, p.z, size.width * s, size.depth * s, r) });
  switch (p.kind) {
    case 'sandbags':
      return { rect: boxFootprint(p.x, p.z, p.width ?? S.sandbags.width, S.sandbags.depth, r) };
    case 'crates':
    case 'jerrycans':
    case 'workbench':
    case 'radio':
    case 'stove':
      return block(S[p.kind]);
    case 'drum':
    case 'tins':
    case 'extinguisher':
      return { circle: [p.x, p.z, S[p.kind] * s] };
    case 'gong':
      return { rect: boxFootprint(p.x, p.z, PROP_SIZE.gong.width, PROP_SIZE.gong.depth, r) };
    case 'desk':
      return { rect: boxFootprint(p.x, p.z, p.width ?? S.desk.width, S.desk.depth, r) };
    case 'table':
      return { rect: boxFootprint(p.x, p.z, p.width ?? 1.4, p.length ?? 3, r) };
    default:
      return null;
  }
}

/** How high up a bunker's prop that's on a wall or hangs from the ceiling reaches (0 for what stands on the floor). */
export function bunkerTop(p: PropConfig): number {
  const S = BUNKER_SIZE;
  switch (p.kind) {
    case 'shutter':
      return (p.y ?? 0) + (p.height ?? S.shutter.height) + 0.3;
    case 'neon':
    case 'map':
    case 'sign':
      return (p.y ?? 2.6) + (p.height ?? S[p.kind].height) / 2;
    case 'fan':
      return (p.y ?? 0) + S.fan;
    case 'duct':
      return (p.y ?? 0) + 0.25;
    case 'lamp':
    case 'tube':
    case 'pipes':
    case 'tray':
      return p.y ?? 0;
    default:
      return 0;
  }
}
