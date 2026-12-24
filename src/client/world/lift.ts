import * as THREE from 'three';
import { LIFT, liftRect, type ElevatorPlan } from '../../shared/maps';
import { textPlane } from './toon';
import type { Collider, Interactable } from './types';

// The elevator on a map of its own (see shared/maps/elevator.ts): what all of them have in common,
// however they look. The shaft you bump into, the doors that shut on you and open again, and the
// signs. Each style's elevator.ts dresses one: castle/ (a winch lift), station/ (a turbolift) and
// bunker/ (a freight lift). Riding it is core/travel.ts's, the same trip as the office's elevator's.

const { width: W, depth: D, height: H, wall: T, doorWidth, doorHeight } = LIFT;
/** The wall either side of the doorway, between it and the shaft's side walls. */
const JAMB = (W - doorWidth) / 2 - T;

/** What a map's elevator is to whoever rides it: as the office's is (see Elevator in ./elevator.ts), but always on its map's floor. */
export interface MapLift {
  group: THREE.Group;
  colliders: Collider[];
  interactable: Interactable;
  /** Opens or shuts the doors; they move there over a moment. */
  setOpen(open: boolean): void;
  /** The sign over the doors: which floor this is. */
  setFloorName(name: string): void;
  update(dt: number): void;
}

/** How a style dresses its elevator, built in the elevator's own frame: +z out through the doors, y up from the floor. */
export interface LiftLook {
  /** What never moves, baked by the style. */
  body: THREE.Object3D;
  /** The doors and whatever moves with them. */
  live: THREE.Object3D;
  /** Moves the doors: 0 shut, 1 open. */
  move(open: number): void;
  sign: { bg: string; color: string; border: string };
  /** Seconds the doors take. */
  seconds: number;
}

/** What a style builds the plain shaft from. */
export interface ShaftMats {
  wall: THREE.Material;
  inside: THREE.Material;
  floor: THREE.Material;
  light: THREE.Material;
}

/** The plain shaft every one of them starts from: walls with a doorway in the front, the car's floor and ceiling, and a light in it. */
export function shaft(mats: ShaftMats, box: (w: number, h: number, d: number) => THREE.BufferGeometry): THREE.Group {
  const g = new THREE.Group();
  const put = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, shadow = true) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = shadow;
    m.receiveShadow = true;
    g.add(m);
  };
  for (const s of [-1, 1]) {
    put(box(T, H, D), mats.wall, s * (W / 2 - T / 2), H / 2, 0);
    put(box(JAMB, H, T), mats.wall, s * (doorWidth / 2 + JAMB / 2), H / 2, D / 2 - T / 2);
  }
  put(box(W - 2 * T, H, T), mats.inside, 0, H / 2, -D / 2 + T / 2);
  put(box(doorWidth, H - doorHeight, T), mats.wall, 0, (H + doorHeight) / 2, D / 2 - T / 2);
  put(box(W - 2 * T, 0.08, D - 2 * T), mats.wall, 0, H - 0.05, 0);
  put(box(W - 2 * T, 0.02, D - T), mats.floor, 0, 0.012, T / 2, false);
  put(box(W - 2 * T, 0.06, D - 2 * T - 0.2), mats.inside, 0, doorHeight + 0.35, -0.1, false);
  put(box(1.2, 0.05, 0.9), mats.light, 0, doorHeight + 0.31, -0.1, false);
  return g;
}

/** Puts a sign up, no bigger than `w` by `h`. */
function sign(text: string, look: LiftLook['sign'], w: number, h: number): ReturnType<typeof textPlane> {
  const s = textPlane(text, { ...look, size: 64 });
  const p = s.geometry.parameters;
  s.scale.multiplyScalar(Math.min(w / p.width, h / p.height));
  return s;
}

/** The elevator in `plan`, looking like `look`, for a style to add to its hall. Its doors stand open until someone rides it. */
export function mapLift(plan: ElevatorPlan, look: LiftLook): MapLift {
  const group = new THREE.Group();
  group.position.set(plan.x, 0, plan.z);
  group.rotation.y = plan.rotY;
  group.add(look.body, look.live);

  // What it is, over the doors, and on a board sticking out over them for whoever comes along the wall.
  const front = D / 2 + 0.03;
  const label = sign(plan.label, look.sign, W - 0.2, 0.52);
  label.position.set(0, H - 0.34, front);
  group.add(label);
  for (const s of [-1, 1]) {
    const blade = sign('🛗 LIFT', look.sign, 1, 0.44);
    blade.position.set(s * 0.012, H + 0.05, D / 2 + 0.6);
    blade.rotation.y = (s * Math.PI) / 2;
    group.add(blade);
  }

  const collider = (x0: number, x1: number, z0: number, z1: number): Collider => {
    const [minX, maxX, minZ, maxZ] = liftRect(plan, x0, x1, z0, z1);
    return { minX, maxX, minZ, maxZ, top: 99 };
  };
  const doorway = collider(-doorWidth / 2, doorWidth / 2, D / 2 - T - 0.06, D / 2);
  const colliders = [
    collider(-W / 2, -W / 2 + T, -D / 2, D / 2),
    collider(W / 2 - T, W / 2, -D / 2, D / 2),
    collider(-W / 2, W / 2, -D / 2, -D / 2 + T),
    collider(-W / 2, -doorWidth / 2, D / 2 - T, D / 2),
    collider(doorWidth / 2, W / 2, D / 2 - T, D / 2),
    doorway,
  ];

  let open = true;
  let openness = 1;
  const settle = () => {
    // Eased: slow to start, slow to stop.
    look.move(openness * openness * (3 - 2 * openness));
    // Shut means shut at once for walking, so nobody slips out while they close.
    doorway.top = open && openness > 0.85 ? -1 : 99;
  };
  settle();

  const at = liftRect(plan, 0, 0, D / 2 - 0.4, D / 2 - 0.4);
  const interactable: Interactable = { kind: 'elevator', x: at[0], z: at[2], radius: 1.9 };
  group.userData.interact = interactable;

  let nameplate: ReturnType<typeof textPlane> | null = null;
  let name = '';
  return {
    group,
    colliders,
    interactable,
    setOpen(v) {
      if (v === open) return;
      open = v;
      settle();
    },
    setFloorName(n) {
      if (n === name) return;
      name = n;
      if (nameplate) {
        nameplate.removeFromParent();
        nameplate.material.map?.dispose();
        nameplate.material.dispose();
        nameplate.geometry.dispose();
      }
      nameplate = sign(n, look.sign, W - 0.4, 0.36);
      nameplate.position.set(0, H - 0.82, front);
      group.add(nameplate);
    },
    update(dt) {
      const want = open ? 1 : 0;
      if (openness === want) return;
      openness = want > openness ? Math.min(1, openness + dt / look.seconds) : Math.max(0, openness - dt / look.seconds);
      settle();
    },
  };
}
