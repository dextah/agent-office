import type { Act } from '../pet';

// How the cat girl holds herself, doing each thing: every joint's turn at a moment, and where her hips are.
// CatGirl fades from one to the next. Turns are in radians: an arm or a leg hangs straight down at rest, -x
// swings it forward, and an elbow bends with -x, a knee with +x. Her left is +x.

type V3 = [number, number, number];

/** From her hip to her knee, from there to her ankle, and from that to the floor under her shoe. */
export const THIGH = 0.125;
export const SHIN = 0.115;
export const SOLE = 0.05;
/** Her hips over the floor, standing. */
export const STAND = THIGH + SHIN + SOLE;

export const TAIL_BONES = 6;
export const JOINTS = ['hips', 'spine', 'head', 'armL', 'armR', 'foreL', 'foreR', 'legL', 'legR', 'shinL', 'shinR', 'footL', 'footR', 'tail0', 'tail1', 'tail2', 'tail3', 'tail4', 'tail5'] as const;
export type Joint = (typeof JOINTS)[number];

/** What she's doing; besides the pet's acts, what she does under a desk, where there's no room to stand: getting there, and being petted. */
export type Doing = Act | 'crawl' | 'snug';

export interface Pose {
  /** Where her hips are, over the spot she's at. */
  at: V3;
  /** Each joint's turn; one left out is at rest. */
  turn: Partial<Record<Joint, V3>>;
  /** What her face does: 1 for eyes wide open and 0 for shut, happy or asleep. */
  eyes: number;
  /** How open her mouth is. */
  mouth: number;
}

const { sin, cos, max, abs, PI } = Math;

/** The tail: how it leaves her back, how each bone turns on from the last, and how it swishes. */
function tail(out: number, bend: number, swish: number, speed: number, t: number, side = 0): Pose['turn'] {
  const turn: Pose['turn'] = {};
  for (let i = 0; i < TAIL_BONES; i++) {
    const wave = sin(t * speed - i * 0.75) * swish * (0.35 + i * 0.16);
    turn[JOINTS[JOINTS.indexOf('tail0') + i]] = i ? [bend, 0, side + wave] : [out, 0, wave];
  }
  return turn;
}
/** Up behind her in an S, the way a cat greets you. */
const tailUp = (t: number, swish: number, speed: number) => tail(-1.95, 0.3, swish, speed, t);

/** How far below her hips the sole of a leg bent like this reaches. */
const reach = (thigh: number, shin: number) => THIGH * cos(thigh) + SHIN * cos(thigh + shin) + SOLE;

/** Walking and running: `p` is how far through a step she is (2π is two steps). */
function gait(p: number, swing: number, knee: number, lean: number): Pick<Pose, 'at' | 'turn'> {
  const leg = (q: number) => {
    const thigh = -sin(q) * swing - knee * 0.12;
    const shin = 0.12 + max(0, cos(q)) * knee;
    return { thigh, shin, foot: -(thigh + shin) * 0.75 };
  };
  const [l, r] = [leg(p), leg(p + PI)];
  return {
    at: [0, max(reach(l.thigh, l.shin), reach(r.thigh, r.shin)), 0],
    turn: {
      hips: [lean * 0.4, sin(p) * -0.12, 0],
      spine: [lean * 0.6, sin(p) * 0.22, sin(p) * 0.03],
      head: [-lean * 0.8, sin(p) * -0.1, sin(p) * 0.04],
      legL: [l.thigh, 0, 0],
      shinL: [l.shin, 0, 0],
      footL: [l.foot, 0, 0],
      legR: [r.thigh, 0, 0],
      shinR: [r.shin, 0, 0],
      footR: [r.foot, 0, 0],
    },
  };
}

/** How far her steps take her for each radian of `p` at a walk, a run and a crawl, so her feet keep pace with the floor. */
export const STRIDE = { walk: 0.105, run: 0.21, crawl: 0.075 };

/**
 * Her pose doing `doing`, `t` seconds on her clock, `p` through her step (see gait) and `call` 0..1 how
 * hard she's calling out just now.
 */
export function pose(doing: Doing, t: number, p: number, call: number): Pose {
  const breath = sin(t * 2.2);
  switch (doing) {
    case 'walk': {
      const g = gait(p, 0.62, 0.75, 0.06);
      return {
        at: g.at,
        turn: { ...g.turn, armL: [sin(p) * 0.6, 0, 0.28], armR: [-sin(p) * 0.6, 0, -0.28], foreL: [-0.35, 0, 0], foreR: [-0.35, 0, 0], ...tailUp(t, 0.3, 5) },
        eyes: 1,
        mouth: 0,
      };
    }
    case 'run': {
      // Arms out behind her, both feet off the floor for a moment in every stride.
      const g = gait(p, 1.0, 1.35, 0.34);
      return {
        at: [0, g.at[1] + abs(cos(p)) * 0.035, 0],
        turn: { ...g.turn, armL: [0.95 + sin(p) * 0.12, 0, 0.5], armR: [0.95 - sin(p) * 0.12, 0, -0.5], foreL: [-0.12, 0, 0], foreR: [-0.12, 0, 0], ...tail(-1.75, 0.08, 0.3, 9, t) },
        eyes: 1,
        mouth: 0.55,
      };
    }
    case 'sit':
      // On the floor with her legs out in front of her and her hands in her lap.
      return {
        at: [0, 0.095, -0.06],
        turn: {
          spine: [0.08 + breath * 0.012, 0, 0],
          head: [-0.1, sin(t * 0.7) * 0.18, sin(t * 0.9) * 0.05],
          legL: [-1.5, 0.12, 0.14],
          legR: [-1.5, -0.12, -0.14],
          shinL: [0.02, 0, 0],
          shinR: [0.02, 0, 0],
          footL: [0.15 + sin(t * 1.7) * 0.12, 0, 0],
          footR: [0.15 - sin(t * 1.7) * 0.12, 0, 0],
          armL: [-0.62, 0, 0.12],
          armR: [-0.62, 0, -0.12],
          foreL: [-0.5, 0, -0.45],
          foreR: [-0.5, 0, 0.45],
          ...tail(-1.62, 0.14, 0.25, 2.2, t, 0.14),
        },
        eyes: 1,
        mouth: 0,
      };
    case 'lie':
    case 'snug': {
      // Flat out on her front like a cat on a rug, her chin up over her folded arms.
      const pat = doing === 'snug';
      return {
        at: [0, 0.135, -0.16],
        turn: {
          hips: [1.52, 0, 0],
          spine: [-0.2 + breath * 0.012, 0, 0],
          head: pat ? [-1.12, sin(t * 5) * 0.08, sin(t * 5) * 0.12] : [-1.12, sin(t * 0.6) * 0.3, sin(t * 0.8) * 0.05],
          legL: [0.0, 0, 0.1],
          legR: [0.0, 0, -0.1],
          shinL: [0.08, 0, 0],
          shinR: [0.08, 0, 0],
          footL: [1.1, 0, 0],
          footR: [1.1, 0, 0],
          armL: [-2.55, 0, 0.5],
          armR: [-2.55, 0, -0.5],
          foreL: [-0.25, 0, -1.25],
          foreR: [-0.25, 0, 1.25],
          ...tail(-0.75, -0.16, pat ? 0.5 : 0.3, pat ? 7 : 1.8, t),
        },
        eyes: pat ? 0 : 1,
        mouth: pat ? 0.35 : 0,
      };
    }
    case 'nap':
      // Curled up on her side, her knees drawn up, her hands under her cheek and her tail round her feet.
      return {
        at: [0.13, 0.155, -0.1],
        turn: {
          hips: [0, -0.5, PI / 2],
          spine: [0.42 + sin(t * 1.5) * 0.025, 0, 0],
          head: [0.16, 0, -0.68],
          legL: [-1.75, 0, 0.02],
          legR: [-1.95, 0, 0],
          shinL: [2.0, 0, 0],
          shinR: [2.05, 0, 0],
          footL: [0.35, 0, 0],
          footR: [0.35, 0, 0],
          armL: [-1.35, 0, -0.2],
          armR: [-1.65, 0, 0.1],
          foreL: [-1.45, 0, 0],
          foreR: [-1.35, 0, 0],
          ...tail(-2.3, -0.5, 0.04, 1.2, t),
        },
        eyes: 0,
        mouth: 0,
      };
    case 'crawl': {
      // On her hands and knees, low enough to go in under a desk.
      const s = sin(p);
      return {
        at: [0, THIGH + 0.06, -0.12],
        turn: {
          hips: [1.5, 0, s * 0.06],
          spine: [-0.06, 0, -s * 0.08],
          head: [-0.98, 0, s * 0.05],
          legL: [-1.5 - s * 0.35, 0, 0.05],
          legR: [-1.5 + s * 0.35, 0, -0.05],
          shinL: [1.5 + s * 0.35, 0, 0],
          shinR: [1.5 - s * 0.35, 0, 0],
          footL: [1.1, 0, 0],
          footR: [1.1, 0, 0],
          armL: [-1.5 + s * 0.35, 0, 0.12],
          armR: [-1.5 - s * 0.35, 0, -0.12],
          foreL: [-1.35 + max(0, cos(p)) * 0.3, 0, 0],
          foreR: [-1.35 + max(0, -cos(p)) * 0.3, 0, 0],
          ...tail(-0.75, -0.1, 0.35, 6, t),
        },
        eyes: 1,
        mouth: 0,
      };
    }
    case 'sniff': {
      // Bent forward with her hands behind her back, looking this way, then that.
      const look = Math.max(-1, Math.min(1, sin(t * 1.3) * 1.8));
      return {
        at: [0, STAND, 0],
        turn: {
          spine: [0.34, look * 0.16, 0],
          head: [-0.24, look * 0.6, look * -0.16],
          hips: [0, look * 0.05, 0],
          armL: [0.75, 0, 0.16],
          armR: [0.75, 0, -0.16],
          foreL: [0, 0, -0.75],
          foreR: [0, 0, 0.75],
          legL: [0, 0, 0.05],
          legR: [0, 0, -0.05],
          footL: [0, 0, -0.05],
          footR: [0, 0, 0.05],
          ...tailUp(t, 0.35, 3.2),
        },
        eyes: 1,
        mouth: 0,
      };
    }
    case 'wag': {
      // Petted: her fists up by her cheeks, swaying on her feet, her eyes shut for joy.
      const sway = sin(t * 5.5);
      return {
        at: [sway * 0.012, STAND + abs(sin(t * 5.5)) * 0.008, 0],
        turn: {
          spine: [0.03, 0, sway * 0.07],
          head: [0.06, 0, sway * 0.12],
          armL: [-0.95, 0, 0.62],
          armR: [-0.95, 0, -0.62],
          foreL: [-1.55, 0, -0.35 + sway * 0.08],
          foreR: [-1.55, 0, 0.35 + sway * 0.08],
          ...tailUp(t, 0.6, 9),
        },
        eyes: 0,
        mouth: 0.8,
      };
    }
    case 'bark': {
      // One arm up high, waving, the other cupped by her mouth; both harder while she's calling out.
      const wave = sin(t * (call > 0 ? 13 : 5.5));
      return {
        at: [0, STAND, 0],
        turn: {
          spine: [-0.03 - call * 0.04, 0, -0.06],
          head: [-0.12 - call * 0.08, 0, 0.08],
          armR: [-0.1, 0, -2.3 - wave * 0.1],
          foreR: [0, 0, 0.1 - wave * (0.35 + call * 0.15)],
          armL: [-0.85, 0, 0.5],
          foreL: [-1.7 + call * 0.15, 0, -0.35],
          legL: [0, 0, 0.06],
          legR: [0, 0, -0.06],
          footL: [0, 0, -0.06],
          footR: [0, 0, 0.06],
          ...tailUp(t, 0.35 + call * 0.2, 6),
        },
        eyes: 1,
        mouth: call,
      };
    }
    default:
      return {
        at: [0, STAND, 0],
        turn: {
          spine: [breath * 0.012, 0, 0],
          head: [breath * -0.01, sin(t * 0.5) * 0.15, sin(t * 0.8) * 0.05],
          armL: [0.04, 0, 0.3 + breath * 0.02],
          armR: [0.04, 0, -0.3 - breath * 0.02],
          foreL: [-0.22, 0, -0.1],
          foreR: [-0.22, 0, 0.1],
          ...tailUp(t, 0.35, 2.4),
        },
        eyes: 1,
        mouth: 0,
      };
  }
}
