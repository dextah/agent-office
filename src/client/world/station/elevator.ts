import * as THREE from 'three';
import { LIFT } from '../../../shared/maps';
import { mapLift, shaft, type MapLift } from '../lift';
import { mergeByMaterial, mesh, roundedBox } from '../toon';
import { box, lit, type Kit } from './kit';

// The station's elevator: a turbolift, a white pod in the wall with rings of light round it, a line
// of light up either side of its doors in the floor's color, and doors that slide apart.

const { width: W, depth: D, height: H, doorWidth, doorHeight, wall: T } = LIFT;

/** The turbolift, if the map has one. */
export function buildLift(kit: Kit): MapLift | undefined {
  const plan = kit.plan.elevator;
  if (!plan) return undefined;
  const { mats } = kit;
  const pod = shaft({ wall: mats.hull, inside: mats.panel, floor: mats.metalDark, light: mats.lamp }, box);
  const front = D / 2 + 0.02;
  // A dark foot and head, and a ring of light under the head.
  pod.add(mesh(box(W + 0.06, 0.16, 0.04), mats.metalDark, 0, H - 0.02, front));
  pod.add(mesh(roundedBox(W + 0.12, 0.22, D + 0.12, 0.3), mats.metalDark, 0, H + 0.1, 0));
  pod.add(mesh(roundedBox(W + 0.02, 0.08, D + 0.02, 0.2), mats.glow, 0, H + 0.24, 0, false));
  for (const s of [-1, 1]) {
    pod.add(mesh(box(0.07, doorHeight, 0.04), mats.accent, s * (doorWidth / 2 + 0.12), doorHeight / 2, front, false));
    pod.add(mesh(box(0.04, 0.05, D - 0.2), mats.accent, s * (W / 2 + 0.01), 1.12, 0, false));
    pod.add(mesh(box(0.05, 0.3, D), mats.metalDark, s * (W / 2 + 0.01), 0.15, 0, false));
    // Inside: rails of light at hand height.
    pod.add(mesh(box(0.03, 0.05, D - 0.6), mats.glow, s * (W / 2 - T - 0.02), 1, 0, false));
  }
  pod.add(mesh(box(doorWidth + 0.31, 0.07, 0.04), mats.accent, 0, doorHeight + 0.035, front, false));
  // The call panel.
  const call = doorWidth / 2 + 0.38;
  pod.add(mesh(box(0.2, 0.36, 0.05), mats.black, call, 1.25, front, false));
  pod.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 16).rotateX(Math.PI / 2), mats.glow, call, 1.27, front + 0.03, false));
  pod.add(mesh(box(0.05, 0.05, 0.68), mats.metalDark, 0, H + 0.3, D / 2 + 0.34, false));

  const live = new THREE.Group();
  // A light that climbs the back of the car, as if it's already on its way.
  const climb = mesh(box(1.5, 0.05, 0.02), lit('#35d6ff', { opacity: 0.8 }), 0, 1, -D / 2 + T + 0.02, false);
  (climb.material as THREE.MeshBasicMaterial).color.copy(mats.glow.color);
  live.add(climb);
  kit.pulses.push({ set: (k) => (climb.position.y = 0.4 + k * 1.8), rate: 0.25, phase: 0 });
  const half = doorWidth / 2 + 0.02;
  const doors = [-1, 1].map((s) => {
    const d = new THREE.Group();
    d.add(mesh(box(half, doorHeight - 0.02, 0.05), mats.panel));
    d.add(mesh(box(0.12, 1.1, 0.06), mats.glow, -s * 0.12, 0.25, 0, false));
    d.add(mesh(box(half - 0.1, 0.1, 0.06), mats.metal, 0, -0.75, 0, false));
    d.position.set(0, doorHeight / 2, D / 2 - T - 0.03);
    live.add(d);
    return { d, s };
  });

  const lift = mapLift(plan, {
    body: mergeByMaterial(pod),
    live,
    sign: { bg: '#0f1a26', color: '#e6f6ff', border: '#35d6ff' },
    seconds: 0.55,
    move(open) {
      for (const { d, s } of doors) d.position.x = s * (half / 2 + open * ((W - doorWidth) / 2 - 0.03));
    },
  });
  kit.colliders.push(...lift.colliders);
  kit.interactables.push(lift.interactable);
  kit.group.add(lift.group);
  return lift;
}
