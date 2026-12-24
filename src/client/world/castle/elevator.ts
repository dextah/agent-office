import * as THREE from 'three';
import { LIFT, type MapPlan } from '../../../shared/maps';
import { mapLift, shaft, type MapLift } from '../lift';
import { mergeByMaterial, mesh, toon } from '../toon';
import type { Kit } from './kit';
import { box, rod } from './shapes';

// The castle's elevator: an oak cage bound in iron, hauled up on ropes by the winch over it. Its two
// barred gates slide back as the winch turns.

const { width: W, depth: D, height: H, doorWidth, doorHeight, wall: T } = LIFT;

/** The winch lift, if the map has one. */
export function buildLift(kit: Kit, plan: MapPlan): MapLift | undefined {
  if (!plan.elevator) return undefined;
  const { wood, woodDark, iron, gold, candle } = kit.mats;
  const planks = shaft({ wall: wood, inside: wood, floor: wood, light: toon('#ffd9a0', { emissive: '#ff9a3c' }) }, box);
  const front = D / 2 + 0.03;
  for (const s of [-1, 1]) {
    // Corner posts, iron bands round it, and a lantern either side of the doorway.
    for (const e of [-1, 1]) planks.add(mesh(box(0.2, H + 0.1, 0.2), woodDark, s * (W / 2 - 0.02), (H + 0.1) / 2, e * (D / 2 - 0.06)));
    for (const y of [0.35, 1.5, H - 0.75]) planks.add(mesh(box(0.05, 0.12, D - 0.1), iron, s * (W / 2 + 0.01), y, 0, false));
    planks.add(mesh(box(0.1, doorHeight, 0.08), iron, s * (doorWidth / 2 + 0.05), doorHeight / 2, front, false));
    const x = s * (doorWidth / 2 + 0.34);
    planks.add(mesh(box(0.05, 0.05, 0.2), iron, x, 2.02, front + 0.08, false));
    planks.add(mesh(box(0.16, 0.24, 0.16), toon('#ffcf7a', { emissive: '#ff9a3c' }), x, 1.84, front + 0.13, false));
    planks.add(mesh(new THREE.ConeGeometry(0.15, 0.12, 4).rotateY(Math.PI / 4), iron, x, 2.02, front + 0.13, false));
    planks.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 6), candle, x, 1.7, front + 0.13, false));
  }
  planks.add(mesh(box(doorWidth + 0.2, 0.1, 0.08), iron, 0, doorHeight + 0.05, front, false));
  // The bell pull, on the right.
  planks.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.6, 5), gold, doorWidth / 2 + 0.2, 1.3, front + 0.02, false));
  planks.add(mesh(new THREE.SphereGeometry(0.05, 8, 6), gold, doorWidth / 2 + 0.2, 1.0, front + 0.02, false));
  // The beam the sign hangs from.
  planks.add(mesh(box(0.12, 0.12, 1.3), woodDark, 0, H + 0.36, D / 2 + 0.35, false));

  const live = new THREE.Group();
  const drum = new THREE.Group();
  // The winch in its frame over the cage, where the hall's high enough for one.
  if (plan.height > H + 2.6) {
    const y = H + 1.35;
    for (const s of [-1, 1]) {
      for (const e of [-1, 1]) planks.add(rod(new THREE.Vector3(s * 0.95, H, e * 0.75), new THREE.Vector3(s * 0.85, y + 0.1, 0), 0.08, woodDark));
      planks.add(mesh(box(0.2, 0.3, 0.3), woodDark, s * 0.85, y, 0));
      // The ropes, down to the cage.
      planks.add(rod(new THREE.Vector3(s * 0.4, y, 0.23), new THREE.Vector3(s * 0.4, H - 0.02, 0.23), 0.025, candle));
    }
    drum.add(mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.5, 10).rotateZ(Math.PI / 2), wood));
    for (const s of [-1, 1]) drum.add(mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.4, 14).rotateZ(Math.PI / 2), candle, s * 0.4, 0, 0));
    // The wheel that turns it, at one end.
    const wheel = new THREE.Group();
    wheel.add(mesh(new THREE.TorusGeometry(0.55, 0.05, 6, 20), woodDark));
    for (let i = 0; i < 4; i++) wheel.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.3, 6).rotateZ((i * Math.PI) / 4), woodDark, 0, 0, 0, false));
    wheel.rotation.y = Math.PI / 2;
    wheel.position.x = 1.08;
    drum.add(wheel);
    drum.position.y = y;
    live.add(drum);
  }
  // The gates: oak bars bound in iron, that slide back behind the front.
  const half = doorWidth / 2 + 0.02;
  const gates = [-1, 1].map((s) => {
    const g = new THREE.Group();
    for (let i = 0; i < 4; i++) g.add(mesh(box(0.1, doorHeight - 0.04, 0.05), wood, -half / 2 + 0.06 + (i * (half - 0.12)) / 3, 0, 0));
    for (const y of [-0.85, 0, 0.85]) g.add(mesh(box(half, 0.12, 0.07), iron, 0, y, 0, false));
    g.position.set(0, doorHeight / 2, D / 2 - T - 0.05);
    live.add(g);
    return { g, s };
  });

  const lift = mapLift(plan.elevator, {
    body: mergeByMaterial(planks),
    live,
    sign: { bg: '#efe3c2', color: '#3b2618', border: '#6b4526' },
    seconds: 0.65,
    move(open) {
      for (const { g, s } of gates) g.position.x = s * (half / 2 + open * ((W - doorWidth) / 2 - 0.06));
      drum.rotation.x = open * Math.PI * 1.5;
    },
  });
  kit.colliders.push(...lift.colliders);
  kit.interactables.push(lift.interactable);
  kit.group.add(lift.group);
  return lift;
}
