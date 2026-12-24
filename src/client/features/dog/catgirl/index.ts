import * as THREE from 'three';
import type { DogState } from '../../../../shared/dog';
import { DESK_SIZE, WING, builtDesks } from '../../../../shared/layout';
import type { Theme } from '../../../../shared/protocol';
import { toonUnique } from '../../../world/toon';
import { FloorPet, type Act } from '../pet';
import { CAT_GIRL_VOICE, type PetSounds } from '../voice';
import { TOP, buildBody, type Body } from './body';
import { dressUp, type Outfit } from './outfit';
import { JOINTS, STRIDE, pose, type Doing, type Joint } from './poses';
import { heart } from './shapes';

/** Seconds it takes to go from one pose to the next. */
const FADE = 0.35;
/** How high her name tag and bubbles float over her ears, standing. */
const TAG_OVER = 0.16;
const BUBBLE_OVER = 0.42;
/** How close to a desk she gets down on her hands and knees: a little nearer than the server walks past one (see nav.ts's R). */
const DUCK = 0.25;
/** What her name tag floats over while she's under a desk. */
const OVER_DESK = DESK_SIZE.height + 0.06;
const HEARTS = 5;

/** Under a desk or half under it, where there's no room for her to stand up. */
export function underDesk(x: number, z: number): boolean {
  // Every desk there could be: where one isn't built yet there's a wall, and she's never there.
  return builtDesks(WING.rows).some((d) => Math.abs(x - d.x) < DESK_SIZE.width / 2 + DUCK && Math.abs(z - d.z) < DESK_SIZE.depth / 2 + DUCK);
}

/**
 * The cat girl, for a floor that picked her over a dog (see shared/pets.ts): she goes where the server sends
 * the dog and does what it does, on two legs. Built in code (body.ts) and posed in code (poses.ts).
 */
export class CatGirl extends FloorPet {
  readonly parts: Body = buildBody();
  private color = -1;
  /** How much of the pose is each thing she's doing: they fade in and out over FADE, adding up to 1. */
  private weights = new Map<Doing, number>();
  /** How far through her step she is (see gait), and seconds since she was last petted. */
  private step = 0;
  private pettedT = 9;
  private hearts: THREE.Mesh[];
  private costume: Theme | null = null;
  private outfit: Outfit | null = null;
  private crown = TOP;
  private under = false;
  private at = new THREE.Vector3();

  /**
   * `hushed`: someone already has this worker's terminal open, so there's no one to call for. `desks`:
   * whether the office's desks are there to duck under (not on another map).
   */
  constructor(
    sounds: PetSounds,
    hushed: (workerId: string) => boolean,
    private desks: () => boolean = () => true,
  ) {
    super(CAT_GIRL_VOICE, sounds, hushed);
    this.body.add(this.parts.root);
    const geo = heart(0.075);
    const pink = toonUnique('#ff6f9c');
    pink.emissive.set('#ff6f9c').multiplyScalar(0.25);
    this.hearts = Array.from({ length: HEARTS }, () => {
      const m = new THREE.Mesh(geo, pink);
      m.raycast = () => {};
      m.visible = false;
      this.root.add(m);
      return m;
    });
  }

  protected look(state: DogState | null) {
    if (!state) return;
    if (state.coat !== this.color) this.parts.paint((this.color = state.coat));
    if (state.act === 'wag' && state.petBy) this.pettedT = 0;
  }

  /** Bat wings and a witch's hat for Halloween, antlers and a scarf for Christmas; null takes it all off. */
  setCostume(theme: Theme | null) {
    if (theme === this.costume) return;
    this.costume = theme;
    this.outfit?.off();
    this.outfit = dressUp(this.parts, theme);
  }

  protected heights() {
    const head = this.crown + (this.outfit?.top ?? 0);
    // Under a desk they're over the desktop, not halfway through it.
    const top = this.under ? Math.max(head, OVER_DESK) : head;
    return { tag: top + TAG_OVER, bubble: top + BUBBLE_OVER };
  }

  protected animate(dt: number, act: Act, speed: number, snap: boolean) {
    const moving = act === 'walk' || act === 'run';
    this.pettedT += dt;
    // Under a desk she crawls, and she's petted lying down.
    this.under = this.desks() && underDesk(this.root.position.x, this.root.position.z);
    const low = this.under && (moving || act === 'wag');
    const doing: Doing = !low ? act : moving ? 'crawl' : 'snug';
    if (moving) this.step += (speed / STRIDE[doing as keyof typeof STRIDE]) * dt;
    this.body.position.y = this.callT < 0.3 && !low ? Math.sin((this.callT / 0.3) * Math.PI) * 0.06 : 0;
    this.pose(dt, doing, snap);
    this.flutter(act === 'wag');
    this.outfit?.move(this.t, act === 'nap' ? 0 : moving || act === 'wag' || act === 'bark' ? 1 : 0.35, act === 'nap' || low);

    // Her name tag keeps over her head, wherever that is now.
    const { joints } = this.parts;
    this.parts.root.updateMatrixWorld(true);
    this.root.worldToLocal(joints.head.getWorldPosition(this.at));
    this.crown = this.at.y + (TOP - 0.515);
  }

  /** Fades toward what she's doing (or straight to it with `snap`), and poses her as all of it together. */
  private pose(dt: number, doing: Doing, snap: boolean) {
    if (!this.weights.has(doing)) this.weights.set(doing, 0);
    let total = 0;
    for (const [d, was] of this.weights) {
      const w = THREE.MathUtils.clamp(was + (d === doing ? 1 : -1) * (snap ? 1 : dt / FADE), 0, 1);
      if (w > 0) this.weights.set(d, w);
      else this.weights.delete(d);
      total += w;
    }
    const { joints, face, ears, bell } = this.parts;
    for (const j of JOINTS) joints[j].rotation.set(0, 0, 0, j === 'hips' ? 'YXZ' : 'XYZ');
    joints.hips.position.set(0, 0, 0);
    const t = this.t;
    // Her calls come three in a row, or two (see FloorPet's update).
    const call = this.callT < 1.3 ? Math.abs(Math.sin((this.callT / 0.43) * Math.PI)) : 0;
    let mouth = 0;
    let eyes = 0;
    for (const [d, weight] of this.weights) {
      const w = total > 0 ? weight / total : 1;
      const p = pose(d, t, this.step, call);
      joints.hips.position.x += p.at[0] * w;
      joints.hips.position.y += p.at[1] * w;
      joints.hips.position.z += p.at[2] * w;
      for (const [name, v] of Object.entries(p.turn) as [Joint, [number, number, number]][]) {
        const r = joints[name].rotation;
        r.set(r.x + v[0] * w, r.y + v[1] * w, r.z + v[2] * w);
      }
      mouth += p.mouth * w;
      eyes += p.eyes * w;
    }

    // Her eyes: open with a blink now and then, or shut, for joy or asleep.
    const blinking = t % 4.1 < 0.13;
    const open = eyes > 0.5 && !blinking;
    for (const e of face.open) e.visible = open;
    face.happy.visible = !open && doing !== 'nap' && !blinking;
    face.asleep.visible = !open && !face.happy.visible;
    face.mouth.visible = mouth > 0.12;
    face.smile.visible = !face.mouth.visible;
    face.mouth.scale.y = Math.max(0.4, mouth);
    // An ear flicks now and then, and both go back a little for a pat.
    const petted = this.weights.get('wag') ?? this.weights.get('snug') ?? 0;
    ears.forEach((ear, i) => {
      const c = (t + i * 2.6) % 5.3;
      ear.rotation.set(-petted * 0.3, 0, (c < 0.3 ? Math.sin((c / 0.3) * Math.PI * 2) * 0.22 : 0) + (i ? 1 : -1) * petted * 0.18);
    });
    bell.rotation.z = Math.sin(t * 9) * (doing === 'run' || doing === 'wag' ? 0.35 : doing === 'walk' ? 0.18 : 0);
  }

  /** Little hearts drifting up round her while she's petted. */
  private flutter(petted: boolean) {
    const t = this.pettedT;
    this.hearts.forEach((h, i) => {
      const k = (t - i * 0.22) / 1.5;
      h.visible = petted && k > 0 && k < 1;
      if (!h.visible) return;
      const side = i % 2 ? 1 : -1;
      const out = 0.27 + (i % 3) * 0.05 + k * 0.05;
      h.position.set(side * out + Math.sin(k * 7 + i) * 0.03, this.crown - 0.42 + k * 0.5, 0.12 - (i % 3) * 0.08);
      h.rotation.set(0, Math.sin(k * 5 + i) * 0.5, side * -0.15);
      h.scale.setScalar(Math.max(0.001, Math.sin(Math.min(1, k * 1.15 + 0.05) * Math.PI)) ** 0.5 * (0.8 + (i % 3) * 0.2));
    });
  }
}
