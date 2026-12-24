import * as THREE from 'three';
import { Person } from '../character';
import type { Interactable } from '../types';
import { mesh, toon } from '../toon';
import type { World } from '../world';
import type { Kit } from './kit';

// The bunker's people who aren't workers: the Duty Officer, who sends for new ones, and the Sentry,
// who sees them out past the blast door when they're sent home.

const BRASS = toon('#c9a227');
const KHAKI = '#7d7a4e';

/** A tunic over the body, belted, in `color`. */
function tunic(person: Person, color: string, belt: THREE.Material) {
  const profile = [
    [0.33, 0.38],
    [0.31, 0.7],
    [0.285, 1.0],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  person.wear(mesh(new THREE.LatheGeometry(profile, 20), toon(color)), 'body');
  person.wear(mesh(new THREE.TorusGeometry(0.315, 0.035, 6, 20).rotateX(Math.PI / 2), belt, 0, 0.56, 0, false), 'body');
  person.wear(mesh(new THREE.BoxGeometry(0.09, 0.075, 0.03), BRASS, 0, 0.56, 0.345, false), 'body');
  // A row of buttons, and a pocket each side.
  for (const y of [0.68, 0.79, 0.9]) person.wear(mesh(new THREE.SphereGeometry(0.018, 8, 6), BRASS, 0, y, 0.315 - (y - 0.68) * 0.08, false), 'body');
}

/** The herald (the Duty Officer), in a khaki tunic and a peaked cap, a headset round it, where the plan has them. */
export function buildHerald(kit: Kit): World['herald'] {
  const hd = kit.plan.herald;
  if (!hd) return undefined;
  const { black, oliveDark, leather } = kit.mats;
  const person = new Person(hd.name, KHAKI, { skin: 2, hair: 1, style: 1 });
  const y = kit.floorAt(hd.x, hd.z);
  person.root.position.set(hd.x, y, hd.z);
  person.root.rotation.y = hd.rotY;
  person.setLabel(hd.name, null);
  person.setDoing(hd.says);
  tunic(person, KHAKI, leather);
  for (const sx of [-1, 1]) person.wear(mesh(new THREE.BoxGeometry(0.16, 0.03, 0.11), BRASS, sx * 0.24, 1.0, 0, false), 'body');
  const cap = new THREE.Group();
  cap.add(mesh(new THREE.CylinderGeometry(0.33, 0.32, 0.11, 20), oliveDark, 0, 0.28, 0));
  cap.add(mesh(new THREE.CylinderGeometry(0.4, 0.33, 0.08, 20), toon(KHAKI), 0, 0.375, 0));
  cap.add(mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.025, 16, 1, false, -0.9, 1.8), black, 0, 0.23, 0.12, false));
  cap.add(mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 10).rotateX(Math.PI / 2), BRASS, 0, 0.31, 0.33, false));
  person.wear(cap, 'head');
  kit.group.add(person.root);
  const interactable: Interactable = { kind: 'herald', x: hd.x + Math.sin(hd.rotY) * 0.9, y, z: hd.z + Math.cos(hd.rotY) * 0.9, radius: 1.9 };
  person.root.userData.interact = interactable;
  kit.interactables.push(interactable);
  kit.colliders.push({ minX: hd.x - 0.35, maxX: hd.x + 0.35, minZ: hd.z - 0.35, maxZ: hd.z + 0.35, top: 99 });
  return { person, interactable };
}

/** One of the guard (the map's escort, see MapPlan.sendHome): a steel helmet, webbing over a tunic in `color`, and a torch in the left hand. */
function sentry(kit: Kit, name: string, color: string): Person {
  const { oliveDark, canvas, black, bulb } = kit.mats;
  const person = new Person(name, color, { skin: 3, hair: 1, style: 6 });
  person.setLabel(name, null);
  tunic(person, color, canvas);
  const helm = new THREE.Group();
  helm.add(mesh(new THREE.SphereGeometry(0.385, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), oliveDark, 0, 0.1, 0));
  helm.add(mesh(new THREE.CylinderGeometry(0.385, 0.45, 0.07, 22, 1, true), toon('#47532b'), 0, 0.075, 0, false));
  helm.add(mesh(new THREE.TorusGeometry(0.387, 0.02, 5, 24).rotateX(Math.PI / 2), black, 0, 0.14, 0, false));
  person.wear(helm, 'head');
  // Straps over the shoulders to the belt, and a pouch either side.
  for (const sx of [-1, 1]) {
    const strap = mesh(new THREE.BoxGeometry(0.05, 0.46, 0.02), canvas, sx * 0.15, 0.79, 0.285, false);
    strap.rotation.x = -0.09;
    person.wear(strap, 'body');
    person.wear(mesh(new THREE.BoxGeometry(0.12, 0.13, 0.07), canvas, sx * 0.2, 0.53, 0.29, false), 'body');
  }
  const torch = new THREE.Group();
  torch.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.24, 10).rotateX(Math.PI / 2), black, 0, 0, 0.05));
  torch.add(mesh(new THREE.CylinderGeometry(0.06, 0.04, 0.07, 12).rotateX(Math.PI / 2), black, 0, 0, 0.2, false));
  torch.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.012, 12).rotateX(Math.PI / 2), bulb, 0, 0, 0.24, false));
  torch.position.set(0, -0.36, 0.04);
  person.wear(torch, 'offhand');
  return person;
}

/** The map's escort (MapPlan.sendHome), on watch at its post, and how to call out another when it's busy. */
export function buildEscort(kit: Kit): World['escort'] {
  const e = kit.plan.sendHome?.escort;
  if (!e) return undefined;
  const make = () => sentry(kit, e.name, e.color);
  const guard = make();
  guard.root.position.set(e.post.x, e.post.y, e.post.z);
  guard.root.rotation.y = e.post.rotY;
  kit.group.add(guard.root);
  return { post: e.post, guard, make };
}
