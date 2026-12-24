import * as THREE from 'three';
import type { Theme } from '../../../../shared/protocol';
import { dogAntlers, dogBatWings, dogScarf, dogWitchHat } from '../../../world/costumes';
import type { Body } from './body';

/** What the cat girl has on for a holiday. */
export interface Outfit {
  /** How far it stands up over her ears, for her name tag to clear it. */
  top: number;
  /** `flap` 0..1 is how hard her wings beat; `folded` lays them back behind her. */
  move(t: number, flap: number, folded: boolean): void;
  off(): void;
}

/**
 * The dog's costumes, on two legs (see costumes.ts, which puts each piece where it goes on the pup): the
 * witch's hat between her ears and the wings turned upright on her back for Halloween; the antlers and the
 * scarf for Christmas. Rudolph's nose stays off: it would hide her face.
 */
export function dressUp(on: Body, theme: Theme | null): Outfit | null {
  if (!theme) return null;
  const worn: THREE.Object3D[] = [];
  const wear = (parent: THREE.Object3D, o: THREE.Object3D, at: [number, number, number], scale: number, turn = 0) => {
    const holder = new THREE.Group();
    holder.position.set(...at);
    holder.scale.setScalar(scale);
    holder.rotation.x = turn;
    holder.add(o);
    holder.traverse((m) => {
      if (!(m as THREE.Mesh).isMesh) return;
      m.castShadow = true;
      // She's picked by her own shapes (see body.ts).
      m.raycast = () => {};
    });
    parent.add(holder);
    worn.push(holder);
  };
  let wings: THREE.Object3D[] = [];
  if (theme === 'halloween') {
    // A little one, on the front of her crown: any bigger and her ears would come through the brim.
    wear(on.hat, dogWitchHat(), [0.01, 0.075, 0.1], 0.86, 0.3);
    const bat = dogBatWings();
    wings = bat.wings;
    wear(on.back, bat.group, [0, -0.08, 0.0], 0.85, -Math.PI / 2);
  } else {
    wear(on.hat, dogAntlers(), [0, 0.02, 0.07], 1.35);
    // Round her neck in her collar's place.
    wear(on.neck, dogScarf(), [0, 0.11, 0.05], 1.0);
  }
  on.bell.visible = theme !== 'christmas';
  on.cowlick.visible = theme !== 'halloween';
  return {
    top: theme === 'halloween' ? 0.09 : 0.1,
    move(t, flap, folded) {
      wings.forEach((w, i) => {
        const sx = i ? 1 : -1;
        w.rotation.z = sx * (folded ? 1.35 : 0.55 + Math.sin(t * (6 + 10 * flap)) * 0.4 * flap);
        w.rotation.y = sx * 0.25;
      });
    },
    off() {
      on.bell.visible = on.cowlick.visible = true;
      for (const o of worn) {
        o.removeFromParent();
        o.traverse((m) => (m as THREE.Mesh).geometry?.dispose());
      }
      // The wings' material is their own; the rest are shared toon ones.
      for (const w of wings) w.traverse((m) => ((m as THREE.Mesh).material as THREE.Material | undefined)?.dispose());
    },
  };
}
