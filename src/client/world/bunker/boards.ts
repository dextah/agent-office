import * as THREE from 'three';
import { BOARD_KEYS, type BoardKey } from '../../../shared/maps';
import type { Interactable } from '../types';
import { mesh, textPlane } from '../toon';
import { meterBox, rod, vec, type Kit } from './kit';

/** The four boards: displays in rugged steel cases on the walls, bolted at the corners, cables down from them and a stencilled plate over each. */
export function buildBoards(kit: Kit): Record<BoardKey, THREE.Mesh> {
  const { plate, steelDark, black, brass } = kit.mats;
  const faces = {} as Record<BoardKey, THREE.Mesh>;
  for (const k of BOARD_KEYS) {
    const bd = kit.plan.boards[k];
    const nx = Math.sin(bd.rotY);
    const nz = Math.cos(bd.rotY);
    const g = new THREE.Group();
    g.position.set(bd.x + nx * 0.08, bd.y, bd.z + nz * 0.08);
    g.rotation.y = bd.rotY;
    const [w, h] = [bd.width + 0.3, bd.height + 0.3];
    g.add(mesh(new THREE.BoxGeometry(w, h, 0.06), black, 0, 0, -0.02));
    for (const s of [-1, 1]) {
      g.add(mesh(meterBox(w, 0.15, 0.14, 1.2), plate, 0, s * (h / 2 - 0.075), 0));
      g.add(mesh(meterBox(0.15, h, 0.14, 1.2), plate, s * (w / 2 - 0.075), 0, 0));
      for (const sy of [-1, 1]) {
        g.add(mesh(new THREE.BoxGeometry(0.3, 0.05, 0.17), steelDark, s * (w / 2 - 0.13), sy * (h / 2), 0, false));
        g.add(mesh(new THREE.BoxGeometry(0.05, 0.3, 0.17), steelDark, s * (w / 2), sy * (h / 2 - 0.13), 0, false));
        g.add(mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.02, 6).rotateX(Math.PI / 2), brass, s * (w / 2 - 0.075), sy * (h / 2 - 0.075), 0.08, false));
      }
      g.add(rod(vec(s * 0.3, -h / 2, -0.03), vec(s * 0.36, -bd.y + 0.02, -0.03), 0.018, black));
    }
    const face = new THREE.Mesh(new THREE.PlaneGeometry(bd.width, bd.height), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    face.position.z = 0.03;
    g.add(face);
    faces[k] = face;
    const label = textPlane(bd.label, { bg: '#2f3a2c', color: '#f2e6c4', size: 64, border: '#c9a227' });
    label.scale.multiplyScalar(0.72);
    label.position.set(0, h / 2 + 0.26, 0.06);
    g.add(label);
    const it: Interactable = { kind: k, x: bd.x + nx * 1.6, z: bd.z + nz * 1.6, radius: 2.4 };
    kit.interactables.push(it);
    g.userData.interact = it;
    kit.group.add(g);
  }
  return faces;
}
