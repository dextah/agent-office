import * as THREE from 'three';
import { LIFT } from '../../../shared/maps';
import { mapLift, shaft, type MapLift } from '../lift';
import { mesh } from '../toon';
import { bake, meterBox, stripes, type Kit } from './kit';

// The bunker's elevator: a freight lift in riveted plate, stripes up its jambs, its doors parting
// upward and downward as a goods lift's do, a red lamp over them while they move.

const { width: W, depth: D, height: H, doorWidth, doorHeight, wall: T } = LIFT;

/** The freight lift, if the map has one. */
export function buildLift(kit: Kit): MapLift | undefined {
  const plan = kit.plan.elevator;
  if (!plan) return undefined;
  const { mats } = kit;
  const box = (w: number, h: number, d: number) => meterBox(w, h, d, 1.2);
  const body = shaft({ wall: mats.plate, inside: mats.plateDark, floor: mats.steelDark, light: mats.tube }, box);
  const front = D / 2 + 0.012;
  const jamb = (W - doorWidth) / 2;
  for (const s of [-1, 1]) {
    body.add(mesh(stripes(doorHeight, 0.2).rotateZ(Math.PI / 2), mats.hazard, s * (doorWidth / 2 + 0.12), doorHeight / 2, front, false));
    // Girders up the corners, and the rails and grab bars inside.
    body.add(mesh(box(0.12, H, 0.12), mats.steelDark, s * (W / 2 - 0.02), H / 2, D / 2));
    body.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, D - 0.5, 8).rotateX(Math.PI / 2), mats.hazard, s * (W / 2 - T - 0.08), 0.95, 0, false));
  }
  body.add(mesh(stripes(doorWidth + 0.4, 0.12), mats.hazard, 0, doorHeight + 0.07, front, false));
  // The hoist on top: a motor and its drum, under the vault.
  body.add(mesh(box(W + 0.1, 0.1, D + 0.06), mats.steelDark, 0, H + 0.04, 0));
  body.add(mesh(box(0.7, 0.42, 0.6), mats.olive, -0.5, H + 0.3, 0.1));
  body.add(mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.8, 14).rotateZ(Math.PI / 2), mats.black, 0.35, H + 0.31, 0.1));
  // The call box, on the right-hand jamb: a big green button and a red one.
  const call = doorWidth / 2 + jamb / 2 + 0.12;
  body.add(mesh(box(0.22, 0.4, 0.08), mats.oliveDark, call, 1.25, D / 2 + 0.04, false));
  const button = (color: string, y: number) => body.add(mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.05, 12).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color }), call, y, D / 2 + 0.09, false));
  button('#59d66f', 1.34);
  button('#d8432f', 1.16);
  body.add(mesh(new THREE.BoxGeometry(0.06, 0.14, 0.06), mats.steelDark, 0, H + 0.05, D / 2 + 0.6, false));
  body.add(mesh(new THREE.BoxGeometry(0.05, 0.05, 0.66), mats.steelDark, 0, H + 0.3, D / 2 + 0.33, false));

  const live = new THREE.Group();
  const half = doorHeight / 2;
  const leaves = [1, -1].map((up) => {
    const leaf = new THREE.Group();
    leaf.add(mesh(box(doorWidth + 0.06, half, 0.05), mats.plateDark));
    leaf.add(mesh(stripes(doorWidth, 0.16), mats.hazard, 0, -up * (half / 2 - 0.09), 0.03, false));
    leaf.add(mesh(new THREE.BoxGeometry(0.5, 0.05, 0.05), mats.steelDark, 0, 0, 0.045, false));
    leaf.position.z = D / 2 - T - 0.03;
    live.add(leaf);
    return { leaf, up };
  });
  const lamp = new THREE.MeshBasicMaterial({ color: '#4a1410', toneMapped: false });
  live.add(mesh(new THREE.SphereGeometry(0.09, 12, 8), lamp, -W / 2 + 0.2, H - 0.82, D / 2 + 0.05, false));

  const lift = mapLift(plan, {
    body: bake(body),
    live,
    sign: { bg: '#2f3a2c', color: '#f2e6c4', border: '#f2b51d' },
    seconds: 0.65,
    move(open) {
      // The top half up behind the header, the bottom one down into the floor.
      for (const { leaf, up } of leaves) leaf.position.y = half + up * (half / 2 + open * (half - 0.07));
      lamp.color.set(open > 0.01 && open < 0.99 ? '#ff4a32' : '#59d66f');
    },
  });
  kit.colliders.push(...lift.colliders);
  kit.interactables.push(lift.interactable);
  kit.group.add(lift.group);
  return lift;
}
