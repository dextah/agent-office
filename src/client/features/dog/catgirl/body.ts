import * as THREE from 'three';
import { HAIR_COLORS } from '../../../../shared/pets';
import { mergeByMaterial, mesh, toon, toonUnique } from '../../../world/toon';
import { SHIN, SOLE, STAND, TAIL_BONES, THIGH, type Joint } from './poses';
import { HEAD, catEar, faceOval, faceStroke, hairCap, lock, onHead, type V3 } from './shapes';

// The cat girl's body, built in code: a chibi mascot in an oversized hoodie, leggings and sneakers, with cat
// ears, a tail, and a bell on her collar. She stands about a meter tall, ears and all. Forward is +z, so her
// left is +x. Her joints (see poses.ts) are plain groups, except the tail, which is one skin over its bones.

/** Her ears' tips over the floor, standing. */
export const TOP = 1.02;

/** Nothing here is drawn, yet rays still hit it (see the dog's UNSEEN). */
const UNSEEN = new THREE.MeshBasicMaterial({ visible: false });

export interface Body {
  /** Everything, standing on 0. */
  root: THREE.Group;
  joints: Record<Joint, THREE.Object3D>;
  ears: [THREE.Object3D, THREE.Object3D];
  /** Her face's parts, of which some are shown at a time (see CatGirl). */
  face: { open: THREE.Object3D[]; happy: THREE.Object3D; asleep: THREE.Object3D; smile: THREE.Object3D; mouth: THREE.Object3D };
  /** Where holiday things go: over her head's middle, round her neck and on her back. */
  hat: THREE.Object3D;
  neck: THREE.Object3D;
  back: THREE.Object3D;
  bell: THREE.Object3D;
  /** The lock standing up on her crown, which a hat goes over. */
  cowlick: THREE.Object3D;
  /** Paints her in HAIR_COLORS[n]: her hair, ears and tail, and the hoodie and eyes that go with them. */
  paint(n: number): void;
}

/** Draws on something rather than being a thing: no outline round it, and in front of what it's drawn on. */
function drawn(m: THREE.MeshToonMaterial, order: number): THREE.MeshToonMaterial {
  m.polygonOffset = true;
  m.polygonOffsetFactor = -order;
  m.polygonOffsetUnits = -order * 2;
  m.userData.outlineParameters = { visible: false };
  return m;
}

export function buildBody(): Body {
  const hair = toonUnique('#fff');
  hair.side = THREE.DoubleSide;
  const tip = toonUnique('#fff');
  const hoodie = toonUnique('#fff');
  const trim = toonUnique('#fff');
  const skin = toon('#ffe3d0');
  const leggings = toon('#4a4e69');
  const shoe = toon('#fffaf3');
  const rubber = toon('#ef6f91');
  const pink = toon('#ff9fb2');

  const group = (parent: THREE.Object3D, x = 0, y = 0, z = 0) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  };
  /** What doesn't move on its own on a joint goes on a group that's merged once it's all there, a draw per material. */
  const fixed: THREE.Group[] = [];
  const still = (parent: THREE.Object3D) => {
    const g = group(parent);
    fixed.push(g);
    return g;
  };

  const root = new THREE.Group();
  const hips = group(root, 0, STAND, 0);
  const spine = group(hips, 0, 0.01, 0);
  const head = group(spine, 0, 0.215, 0);

  // ---- The hoodie: wide at the hem and big at the cuffs, with a hood down her back and a pocket ----
  const torso = still(spine);
  const profile = [
    [0.001, -0.075], [0.125, -0.075], [0.143, -0.066], [0.15, -0.048], [0.15, -0.025], [0.158, -0.005], [0.155, 0.05], [0.142, 0.11], [0.12, 0.165], [0.088, 0.2], [0.05, 0.215], [0.001, 0.215],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  torso.add(mesh(new THREE.LatheGeometry(profile, 28).scale(1, 1, 0.84), hoodie));
  const hem = mesh(new THREE.TorusGeometry(0.143, 0.014, 8, 28), trim, 0, -0.05, 0);
  hem.rotation.x = Math.PI / 2;
  hem.scale.y = 0.84;
  torso.add(hem);
  const hood = mesh(new THREE.TorusGeometry(0.082, 0.036, 10, 22), hoodie, 0, 0.192, -0.028);
  hood.rotation.x = Math.PI / 2 - 0.3;
  hood.scale.set(1.12, 1, 1);
  torso.add(hood);
  const bag = mesh(new THREE.SphereGeometry(0.075, 16, 12), hoodie, 0, 0.145, -0.112);
  bag.scale.set(1.1, 1.05, 0.55);
  torso.add(bag);
  // The pocket, with a paw print on it.
  const pocket = mesh(new THREE.SphereGeometry(1, 24, 16).scale(0.092, 0.052, 0.046), trim, 0, 0.032, 0.1);
  torso.add(pocket);
  const pad = toon('#ff9fb2');
  const paw = (x: number, y: number, r: number) => {
    const p = mesh(new THREE.SphereGeometry(r, 12, 8), pad, x, 0.032 + y, 0.1 + 0.046 * Math.sqrt(1 - (x / 0.092) ** 2 - (y / 0.052) ** 2), false);
    p.scale.z = 0.4;
    torso.add(p);
  };
  paw(0, -0.01, 0.017);
  for (const [x, y] of [[-0.026, 0.008], [-0.01, 0.021], [0.01, 0.021], [0.026, 0.008]]) paw(x, y, 0.0082);
  for (const sx of [-1, 1]) {
    const string = mesh(new THREE.CapsuleGeometry(0.006, 0.05, 3, 6), shoe, sx * 0.04, 0.125, 0.119, false);
    string.rotation.x = -0.3;
    torso.add(string);
  }

  // Her collar, with a bell on it.
  const neck = group(spine, 0, 0.205, 0.012);
  const collar = still(neck);
  const band = mesh(new THREE.TorusGeometry(0.086, 0.014, 8, 26), toon('#e63960'));
  band.rotation.x = Math.PI / 2 + 0.22;
  collar.add(band);
  const bell = group(neck, 0, -0.03, 0.106);
  const chime = still(bell);
  const gold = toon('#ffd166');
  chime.add(mesh(new THREE.SphereGeometry(0.027, 16, 12), gold));
  const lip = mesh(new THREE.TorusGeometry(0.027, 0.005, 6, 18), gold);
  lip.rotation.x = Math.PI / 2;
  chime.add(lip);
  const slot = drawn(toonUnique('#5b3f1d'), 1);
  chime.add(mesh(new THREE.SphereGeometry(0.007, 8, 6), slot, 0, -0.013, 0.023, false));

  // ---- Arms and legs --------------------------------------------------------------------------------
  const arm = (sx: number) => {
    const upper = group(spine, sx * 0.112, 0.158, 0);
    const a = still(upper);
    a.add(mesh(new THREE.CapsuleGeometry(0.044, 0.1, 6, 12), hoodie, 0, -0.055, 0));
    const fore = group(upper, 0, -0.115, 0);
    const f = still(fore);
    f.add(mesh(new THREE.CylinderGeometry(0.044, 0.057, 0.105, 14), hoodie, 0, -0.052, 0));
    f.add(mesh(new THREE.SphereGeometry(0.044, 14, 10), hoodie));
    const cuff = mesh(new THREE.TorusGeometry(0.048, 0.013, 8, 18), trim, 0, -0.105, 0);
    cuff.rotation.x = Math.PI / 2;
    f.add(cuff);
    const hand = mesh(new THREE.SphereGeometry(0.036, 14, 10), skin, 0, -0.128, 0);
    f.add(hand);
    return [upper, fore];
  };
  const leg = (sx: number) => {
    const thigh = group(hips, sx * 0.062, 0, 0);
    const a = still(thigh);
    a.add(mesh(new THREE.CapsuleGeometry(0.052, THIGH, 6, 12), leggings, 0, -THIGH / 2, 0));
    const shin = group(thigh, 0, -THIGH, 0);
    const b = still(shin);
    b.add(mesh(new THREE.CapsuleGeometry(0.047, SHIN - 0.02, 6, 12), leggings, 0, -SHIN / 2, 0));
    const foot = group(shin, 0, -SHIN, 0);
    const c = still(foot);
    const upper = mesh(new THREE.SphereGeometry(0.056, 16, 12), shoe, 0, -0.012, 0.02);
    upper.scale.set(1, 0.72, 1.4);
    c.add(upper);
    const sole = mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.018, 20), rubber, 0, -SOLE + 0.009, 0.02);
    sole.scale.z = 1.42;
    c.add(sole);
    const ankle = mesh(new THREE.TorusGeometry(0.046, 0.012, 8, 18), rubber, 0, 0.018, 0);
    ankle.rotation.x = Math.PI / 2;
    c.add(ankle);
    return [thigh, shin, foot];
  };
  const [armL, foreL] = arm(1);
  const [armR, foreR] = arm(-1);
  const [legL, shinL, footL] = leg(1);
  const [legR, shinR, footR] = leg(-1);

  // ---- Her head -------------------------------------------------------------------------------------
  const mid = group(head, 0, HEAD[1] - 0.022, 0.008);
  const skull = still(mid);
  skull.add(mesh(new THREE.SphereGeometry(1, 32, 24).scale(...HEAD), skin));
  const cheeks = drawn(toonUnique('#ffb3b8'), 1);
  for (const sx of [-1, 1]) skull.add(mesh(faceOval(sx * 0.12, -0.082, 0.026, 0.013, 0.0015), cheeks, 0, 0, 0, false));

  skull.add(mesh(hairCap(1.085), hair));
  const strand = (points: THREE.Vector3[], width: number, thick = 0.02) => skull.add(mesh(lock(points, width, thick), hair));
  // The bangs, each swept a little to the side, and longer toward her temples.
  for (const [a, end, width] of [[-0.98, -0.02, 0.04], [-0.64, 0.2, 0.046], [-0.3, 0.3, 0.046], [0.05, 0.24, 0.046], [0.38, 0.32, 0.044], [0.7, 0.16, 0.044], [1.0, -0.04, 0.038]]) {
    strand([onHead(a * 0.55 + 0.05, 1.2, 1.08), onHead(a * 0.85 + 0.06, 0.82, 1.13), onHead(a + 0.03, 0.5, 1.14), onHead(a - 0.05, end, 1.1)], width);
  }
  // Long locks framing her face, and a bob behind, flicked out at the ends.
  for (const sx of [-1, 1]) {
    strand([onHead(sx * 1.2, 0.75, 1.08), onHead(sx * 1.26, 0.2, 1.14), onHead(sx * 1.16, -0.45, 1.16), new THREE.Vector3(sx * 0.128, -0.215, 0.1)], 0.042, 0.024);
  }
  for (let i = 0; i < 9; i++) {
    const a = 1.55 + (i / 8) * (2 * Math.PI - 3.1);
    const low = onHead(a, -0.62, 1.2);
    strand([onHead(a, 0.5, 1.04), onHead(a, -0.05, 1.13), low, new THREE.Vector3(low.x * 1.12, i % 2 ? -0.195 : -0.175, low.z * 1.16)], 0.062, 0.028);
  }
  // The one that won't lie down.
  const cowlick = still(mid);
  cowlick.add(mesh(lock([new THREE.Vector3(0, 0.19, 0.0), new THREE.Vector3(0.01, 0.245, 0.02), new THREE.Vector3(0.045, 0.262, 0.05), new THREE.Vector3(0.075, 0.232, 0.065)], 0.016, 0.009), hair));

  const ears = [1, -1].map((sx) => {
    const ear = group(mid, sx * 0.112, 0.145, 0.0);
    ear.rotation.set(-0.05, sx * 0.25, -sx * 0.38);
    const flick = group(ear);
    const e = still(flick);
    e.add(mesh(catEar(0.066, 0.135, 0.034), hair));
    e.add(mesh(catEar(0.043, 0.098, 0.022), pink, 0, 0.012, 0.018, false));
    return flick;
  }) as unknown as [THREE.Object3D, THREE.Object3D];

  // ---- Her face -------------------------------------------------------------------------------------
  const white = drawn(toonUnique('#ffffff'), 2);
  const iris = drawn(toonUnique('#fff'), 3);
  const glow = drawn(toonUnique('#fff'), 4);
  const ink = drawn(toonUnique('#2a2238'), 5);
  const shine = drawn(toonUnique('#ffffff'), 6);
  // Unlit in the shade they'd go grey.
  for (const m of [white, shine]) m.emissive.set('#ffffff').multiplyScalar(0.35);
  const on = (g: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material) => g.add(mesh(geo, m, 0, 0, 0, false));
  const open: THREE.Object3D[] = [];
  const happy = still(mid);
  const asleep = still(mid);
  for (const sx of [1, -1]) {
    const x = sx * 0.081;
    const y = -0.022;
    // Scaled about its own middle to blink.
    const eye = group(mid, 0, y, 0);
    const e = still(eye);
    const inner = group(e, 0, -y, 0);
    on(inner, faceOval(x, y, 0.041, 0.052, 0.002), white);
    on(inner, faceOval(x - sx * 0.002, y - 0.001, 0.033, 0.048, 0.003), iris);
    on(inner, faceOval(x - sx * 0.002, y - 0.018, 0.027, 0.028, 0.0036, 0.75), glow);
    on(inner, faceOval(x - sx * 0.002, y + 0.004, 0.014, 0.024, 0.0042), ink);
    on(inner, faceOval(x + 0.012, y + 0.021, 0.0125, 0.0145, 0.005), shine);
    on(inner, faceOval(x - 0.013, y - 0.024, 0.0065, 0.0075, 0.005), shine);
    on(inner, faceStroke([[x - sx * 0.041, y + 0.026], [x - sx * 0.018, y + 0.051], [x + sx * 0.016, y + 0.052], [x + sx * 0.04, y + 0.03], [x + sx * 0.054, y + 0.026]], 0.017, 0.0046, [0.3, 0.2]), ink);
    open.push(eye);
    on(skull, faceStroke([[x - sx * 0.026, 0.057], [x + sx * 0.004, 0.068], [x + sx * 0.034, 0.06]], 0.008, 0.0025), ink);
    // Shut: ^ when she's happy, a soft U asleep.
    on(happy, faceStroke([[x - 0.038, y - 0.016], [x - 0.02, y + 0.01], [x, y + 0.018], [x + 0.02, y + 0.01], [x + 0.038, y - 0.016]], 0.013, 0.003, [0.5, 0.5]), ink);
    on(asleep, faceStroke([[x - 0.036, y - 0.006], [x - 0.018, y - 0.021], [x, y - 0.026], [x + 0.018, y - 0.021], [x + 0.036, y - 0.006]], 0.011, 0.003, [0.5, 0.5]), ink);
  }
  // A cat's smile, and her mouth open with a little fang.
  const my = -0.096;
  const smile = still(mid);
  on(smile, faceStroke([[-0.03, my + 0.004], [-0.022, my - 0.008], [-0.01, my - 0.008], [0, my + 0.003], [0.01, my - 0.008], [0.022, my - 0.008], [0.03, my + 0.004]], 0.0065, 0.0025, [0.7, 0.7]), ink);
  const mouth = group(mid, 0, my, 0);
  const m = still(mouth);
  const lips = group(m, 0, -my, 0);
  on(lips, faceOval(0, my - 0.002, 0.027, 0.024, 0.002, 0.45), drawn(toonUnique('#8e2f4a'), 2));
  on(lips, faceOval(0, my - 0.015, 0.016, 0.009, 0.003), drawn(toonUnique('#ff8fa6'), 3));
  on(lips, faceOval(0.013, my + 0.004, 0.005, 0.007, 0.0035), shine);

  // ---- Her tail, one skin over its bones ------------------------------------------------------------
  const tail = tailSkin(hair, tip);
  tail.root.position.set(0, 0.015, -0.1);
  hips.add(tail.root);

  // Merged last, once everything is where it goes. Drawn-on parts keep their order by their materials.
  for (const g of fixed) {
    const merged = mergeByMaterial(g);
    for (const o of g.children.slice()) {
      o.traverse((c) => (c as THREE.Mesh).geometry?.dispose());
      g.remove(o);
    }
    g.add(...merged.children.slice());
  }

  // What the mouse picks her by, instead of every triangle of her.
  root.traverse((o) => ((o as THREE.Mesh).isMesh ? (o.raycast = () => {}) : undefined));
  const pick = (parent: THREE.Object3D, geo: THREE.BufferGeometry, at: V3) => parent.add(mesh(geo, UNSEEN, ...at, false));
  pick(mid, new THREE.SphereGeometry(0.235, 12, 8), [0, 0, 0]);
  for (const e of ears) pick(e, new THREE.SphereGeometry(0.055, 8, 6), [0, 0.06, 0]);
  pick(spine, new THREE.CapsuleGeometry(0.15, 0.06, 4, 10), [0, 0.06, 0]);
  for (const l of [legL, legR]) pick(l, new THREE.CapsuleGeometry(0.06, 0.08, 3, 8), [0, -0.06, 0]);
  for (const s of [shinL, shinR]) pick(s, new THREE.CapsuleGeometry(0.06, 0.09, 3, 8), [0, -0.08, 0]);
  for (const f of [foreL, foreR]) pick(f, new THREE.CapsuleGeometry(0.055, 0.1, 3, 8), [0, -0.05, 0]);

  return {
    root,
    joints: { hips, spine, head, armL, armR, foreL, foreR, legL, legR, shinL, shinR, footL, footR, ...tail.joints },
    ears,
    face: { open, happy, asleep, smile, mouth },
    hat: mid,
    neck,
    back: spine,
    bell,
    cowlick,
    paint(n) {
      const [main, light, top, eye] = HAIR_COLORS[n] ?? HAIR_COLORS[0];
      hair.color.set(main);
      tip.color.set(light);
      hoodie.color.set(top);
      trim.color.set(top).lerp(new THREE.Color('#ffffff'), 0.55);
      iris.color.set(eye).multiplyScalar(0.45);
      glow.color.set(eye).lerp(new THREE.Color('#ffffff'), 0.25);
      // The white one glows a little, as the white dog does, so she isn't beige at dusk.
      hair.emissive.set(main).multiplyScalar(n === HAIR_COLORS.length - 1 ? 0.3 : 0);
    },
  };
}

/** Her tail along its bones, each `LEN` on from the last: her hair's color, with a light tip. */
function tailSkin(main: THREE.Material, light: THREE.Material) {
  const LEN = 0.075;
  const bones: THREE.Bone[] = [];
  const root = new THREE.Group();
  for (let i = 0; i < TAIL_BONES; i++) {
    const b = new THREE.Bone();
    b.position.y = i ? LEN : 0;
    (bones[i - 1] ?? root).add(b);
    bones.push(b);
  }
  root.updateMatrixWorld(true);
  const long = LEN * TAIL_BONES;
  const radius = (k: number) => 0.024 + 0.014 * Math.sin(Math.min(1, k * 1.25) * Math.PI * 0.62);
  const part = (from: number, to: number, mat: THREE.Material) => {
    const profile: THREE.Vector2[] = [];
    for (let i = 0; i <= 14; i++) {
      const k = THREE.MathUtils.lerp(from, to, i / 14);
      // Rounded off at the very end.
      const round = k > 0.9 ? Math.sqrt(Math.max(0, 1 - ((k - 0.9) / 0.1) ** 2)) : 1;
      profile.push(new THREE.Vector2(Math.max(0.0005, radius(k) * round), k * long));
    }
    const geo = new THREE.LatheGeometry(profile, 12);
    const { position } = geo.attributes;
    const index: number[] = [];
    const weight: number[] = [];
    for (let i = 0; i < position.count; i++) {
      // Half of each bone at the joint between them, so it bends round rather than folds.
      const at = THREE.MathUtils.clamp(position.getY(i) / LEN - 0.5, 0, TAIL_BONES - 1.001);
      const b = Math.floor(at);
      index.push(b, b + 1, 0, 0);
      weight.push(1 - (at - b), at - b, 0, 0);
    }
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(index, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weight, 4));
    const skin = new THREE.SkinnedMesh(geo, mat);
    skin.castShadow = skin.receiveShadow = true;
    // Its bounds are the straight tail's: it would vanish at the edge of the screen.
    skin.frustumCulled = false;
    root.add(skin);
    skin.updateMatrixWorld(true);
    skin.bind(new THREE.Skeleton(bones));
  };
  part(0, 0.76, main);
  part(0.76, 1, light);
  return { root, joints: Object.fromEntries(bones.map((b, i) => [`tail${i}`, b])) as unknown as Record<Extract<Joint, `tail${number}`>, THREE.Object3D> };
}
