import * as THREE from 'three';
import type { PropConfig } from '../../../shared/maps';
import { mesh, toon } from '../toon';
import { placed } from '../station/kit';
import { MAX_LIGHTS, rod, vec, type Kit } from './kit';
import { vaultPoint } from './shell';
import { glow } from './textures';

// What's overhead in the bunker: the steel ribs the vault rests on, the pipes, the cable tray and the
// duct along the ceiling, the fans, the caged lamps and the fluorescent tubes.
//
// From the bunker in Panzerplatte's fork of the office (github.com/Panzerplatte/agent-office,
// src/client/world/bunker/shellparts/, MIT).

const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
/** A tube `len` long, along z. */
const along = (r: number, len: number, seg = 10) => new THREE.CylinderGeometry(r, r, len, seg, 1, true).rotateX(Math.PI / 2);

/** An I-beam across the hall at `z`: up from a bracket on one long wall, round the vault, flat along the ceiling, and down to the other. */
export function rib(kit: Kit, p: PropConfig) {
  const { minX, maxX } = kit.plan.bounds;
  const { steelDark, black } = kit.mats;
  const D = 0.2;
  const F = 0.18;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 6; i++) {
    const [d, y] = vaultPoint(kit.height, i / 6, D / 2);
    pts.push(vec(minX + d, y, p.z));
  }
  for (let i = 6; i >= 0; i--) pts.push(vec(maxX - (pts[i].x - minX), pts[i].y, p.z));
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]];
    const len = a.distanceTo(b) + 0.02;
    const beam = placed((a.x + b.x) / 2, (a.y + b.y) / 2, p.z);
    beam.rotation.z = Math.atan2(b.y - a.y, b.x - a.x);
    for (const s of [-1, 1]) beam.add(mesh(box(len, 0.03, F), steelDark, 0, s * (D / 2 - 0.015), 0, false));
    beam.add(mesh(box(len, D, 0.03), steelDark, 0, 0, 0, false));
    kit.still.add(beam);
  }
  for (const [x, s] of [
    [minX, 1],
    [maxX, -1],
  ]) {
    const y = pts[0].y;
    kit.still.add(mesh(box(0.12, 0.6, F + 0.06), steelDark, x + s * 0.06, y - 0.2, p.z, false));
    for (const dy of [-0.05, -0.38]) kit.still.add(mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.03, 6).rotateZ(Math.PI / 2), black, x + s * 0.13, y + dy, p.z, false));
  }
}

/** Something hung from the ceiling along its run: built along z, `y` up, with `each(z)` putting up a hanger every `step`. */
function run(kit: Kit, p: PropConfig, step: number, build: (g: THREE.Group, len: number) => void, each: (g: THREE.Group, z: number) => void) {
  const g = placed(p.x, p.y ?? kit.height - 0.5, p.z, p.rotY ?? 0);
  const len = p.length ?? 10;
  build(g, len);
  for (let z = -len / 2 + step / 2; z < len / 2; z += step) each(g, z);
  kit.still.add(g);
}

/** Two pipes side by side, heating and water, with a flange and a hanger every few meters. */
export function pipes(kit: Kit, p: PropConfig) {
  const up = kit.height - (p.y ?? kit.height - 0.5);
  const lines = [
    { x: -0.16, r: 0.1, mat: toon('#9c4a32') },
    { x: 0.15, r: 0.07, mat: toon('#5f7a4a') },
  ];
  run(
    kit,
    p,
    3,
    (g, len) => lines.forEach((l) => g.add(mesh(along(l.r, len), l.mat, l.x, 0, 0, false))),
    (g, z) => {
      for (const l of lines) {
        g.add(mesh(along(l.r * 1.35, 0.07), l.mat, l.x, 0, z, false));
        g.add(rod(vec(l.x, l.r, z + 0.2), vec(l.x, up, z + 0.2), 0.012, kit.mats.steelDark));
      }
    },
  );
}

/** A cable tray, a few cables lying in it. */
export function tray(kit: Kit, p: PropConfig) {
  const up = kit.height - (p.y ?? kit.height - 0.5);
  const w = p.width ?? 0.5;
  run(
    kit,
    p,
    2.5,
    (g, len) => {
      const metal = toon('#9aa2a8');
      g.add(mesh(box(w, 0.02, len), metal, 0, 0, 0, false));
      for (const s of [-1, 1]) g.add(mesh(box(0.02, 0.1, len), metal, (s * w) / 2, 0.05, 0, false));
      for (const [x, r, c] of [
        [-0.12, 0.04, '#26262a'],
        [0, 0.035, '#c8552b'],
        [0.13, 0.03, '#26262a'],
      ] as const)
        g.add(mesh(along(r, len, 6), toon(c), x, 0.05, 0, false));
    },
    (g, z) => {
      for (const s of [-1, 1]) g.add(rod(vec((s * (w + 0.04)) / 2, 0, z), vec((s * (w + 0.04)) / 2, up, z), 0.01, kit.mats.steelDark));
    },
  );
}

/** The ventilation duct: galvanized, in lengths with flanges, a grille under every third one. */
export function duct(kit: Kit, p: PropConfig) {
  const up = kit.height - (p.y ?? kit.height - 0.6);
  const [w, h] = [p.width ?? 0.8, 0.5];
  let n = 0;
  run(
    kit,
    p,
    2,
    (g, len) => g.add(mesh(box(w, h, len), toon('#a3acb3'), 0, 0, 0, false)),
    (g, z) => {
      g.add(mesh(box(w + 0.06, h + 0.06, 0.05), kit.mats.steel, 0, 0, z, false));
      g.add(mesh(box(0.04, up - h / 2, 0.04), kit.mats.steelDark, 0, (up + h / 2) / 2, z + 0.4, false));
      if (n++ % 3 !== 1) return;
      g.add(mesh(box(w - 0.24, 0.02, 0.7), kit.mats.black, 0, -h / 2 - 0.005, z + 1, false));
      for (let i = 0; i < 6; i++) g.add(mesh(box(w - 0.24, 0.02, 0.04), kit.mats.steel, 0, -h / 2 - 0.02, z + 0.7 + i * 0.12, false));
    },
  );
}

/** A fan behind a grille in a wall, turning. */
export function fan(kit: Kit, p: PropConfig) {
  const r = 0.42;
  const { steel, steelDark, black } = kit.mats;
  const g = placed(p.x, p.y ?? 3.4, p.z, p.rotY ?? 0);
  g.add(mesh(box(r * 2.4, r * 2.4, 0.12), steel, 0, 0, 0.04, false));
  g.add(mesh(new THREE.CylinderGeometry(r, r, 0.02, 24).rotateX(Math.PI / 2), black, 0, 0, 0.1, false));
  g.add(mesh(new THREE.TorusGeometry(r, 0.04, 6, 24), steelDark, 0, 0, 0.14, false));
  const blades = placed(0, 0, 0.13);
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i * Math.PI) / 2;
    const b = mesh(box(r * 0.86, r * 0.32, 0.015), steelDark, r * 0.45, 0, 0, false);
    b.rotation.x = 0.35;
    arm.add(b);
    blades.add(arm);
  }
  g.add(blades);
  for (let i = -2; i <= 2; i++) g.add(mesh(box(0.014, 2 * Math.sqrt(r * r - (i * r * 0.36) ** 2), 0.014), steelDark, i * r * 0.36, 0, 0.2, false));
  kit.group.add(g);
  kit.moving.push((_t, dt) => (blades.rotation.z += dt * 7));
}

/** A soft glow round a bulb: one sprite, `size` across. */
function halo(kit: Kit, x: number, y: number, z: number, size: number, color: string) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap(kit), color, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  s.scale.setScalar(size);
  s.position.set(x, y, z);
  kit.group.add(s);
}

const glows = new WeakMap<Kit, THREE.Texture>();
/** The picture every halo in this bunker shares. */
function glowMap(kit: Kit): THREE.Texture {
  let t = glows.get(kit);
  if (!t) glows.set(kit, (t = glow()));
  return t;
}

/** A bulb in a wire cage under an enamel shade, on a cord from the ceiling; the first few light the hall for real. */
export function lamp(kit: Kit, p: PropConfig) {
  const y = p.y ?? kit.height - 1.6;
  const { oliveDark, black, bulb } = kit.mats;
  const g = placed(p.x, y, p.z);
  g.add(mesh(new THREE.CylinderGeometry(0.014, 0.014, kit.height - y - 0.18, 4), black, 0, (kit.height - y + 0.18) / 2, 0, false));
  g.add(mesh(new THREE.ConeGeometry(0.3, 0.18, 16), oliveDark, 0, 0.12, 0, false));
  g.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.1, 8), oliveDark, 0, 0.23, 0, false));
  g.add(mesh(new THREE.SphereGeometry(0.1, 12, 8), bulb, 0, -0.05, 0, false));
  for (let i = 0; i < 4; i++) g.add(mesh(new THREE.TorusGeometry(0.15, 0.009, 4, 14, Math.PI).rotateX(Math.PI).rotateY((i * Math.PI) / 4), black, 0, 0, 0, false));
  g.add(mesh(new THREE.TorusGeometry(0.15, 0.011, 4, 18).rotateX(Math.PI / 2), black, 0, 0, 0, false));
  kit.still.add(g);
  halo(kit, p.x, y - 0.05, p.z, 1.2, '#ffc56e');
  if (!p.light || kit.lights.length >= MAX_LIGHTS) return;
  const light = new THREE.PointLight('#ffdcae', 12, 13, 1.4);
  light.position.set(p.x, y - 0.3, p.z);
  kit.group.add(light);
  kit.lights.push(light);
}

/** A pair of fluorescent tubes in a housing, on chains, along z. */
export function tube(kit: Kit, p: PropConfig) {
  const len = p.length ?? 2.2;
  const y = p.y ?? kit.height - 1;
  const g = placed(p.x, y, p.z, p.rotY ?? 0);
  g.add(mesh(box(0.32, 0.07, len), kit.mats.enamel, 0, 0.06, 0, false));
  for (const s of [-1, 1]) {
    g.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, len - 0.12, 8).rotateX(Math.PI / 2), kit.mats.tube, s * 0.08, 0, 0, false));
    g.add(rod(vec(0, 0.09, s * (len / 2 - 0.2)), vec(0, kit.height - y, s * (len / 2 - 0.2)), 0.008, kit.mats.black));
  }
  kit.still.add(g);
}
