import * as THREE from 'three';
import { mesh, toon } from '../toon';
import { canvasTexture } from '../texture';
import { painted, rod, vec } from './kit';
import { STENCIL, seeded } from './textures';

// What's stacked about the bunker: supply crates, oil drums, jerrycans, tins, the fire point and
// sandbags. Each is built in its own frame, standing on y = 0; what goes against a wall has the wall
// behind it at z = 0 and faces +z.
//
// From the bunker in Panzerplatte's fork of the office (github.com/Panzerplatte/agent-office,
// src/client/world/bunker/, MIT).

const WOOD = '#b98a54';
const WOOD_DARK = '#7a5432';
const STEEL_DARK = '#4a5162';
const OLIVE = '#56643a';

/** A wooden crate's side: planks inside a frame, a cross brace, and a number stencilled on. */
function crateTexture(label: string, wood: string): THREE.CanvasTexture {
  return canvasTexture(128, 128, (g) => {
    g.fillStyle = wood;
    g.fillRect(0, 0, 128, 128);
    // Planks, each a touch lighter or darker, with dark seams between.
    const rand = seeded(label.length * 97 + label.charCodeAt(0));
    for (let i = 0; i < 5; i++) {
      g.fillStyle = `rgba(${rand() < 0.5 ? '255,240,210' : '60,30,10'},${0.06 + rand() * 0.1})`;
      g.fillRect(0, i * 25.6, 128, 25.6);
      g.fillStyle = 'rgba(60,32,12,0.55)';
      g.fillRect(0, i * 25.6, 128, 2);
    }
    // The grain: a few thin streaks.
    g.strokeStyle = 'rgba(70,40,15,0.25)';
    g.lineWidth = 1;
    for (let i = 0; i < 14; i++) {
      const y = rand() * 128;
      g.beginPath();
      g.moveTo(rand() * 40, y);
      g.lineTo(60 + rand() * 68, y + (rand() - 0.5) * 4);
      g.stroke();
    }
    // The frame and the brace across it.
    g.fillStyle = WOOD_DARK;
    g.fillRect(0, 0, 128, 13);
    g.fillRect(0, 115, 128, 13);
    g.fillRect(0, 0, 13, 128);
    g.fillRect(115, 0, 13, 128);
    g.save();
    g.translate(64, 64);
    g.rotate(-Math.PI / 4);
    g.globalAlpha = 0.85;
    g.fillRect(-80, -6, 160, 12);
    g.restore();
    // Nails at the corners.
    g.fillStyle = '#3b3b3b';
    for (const [x, y] of [
      [6, 6],
      [122, 6],
      [6, 122],
      [122, 122],
    ])
      g.fillRect(x - 2, y - 2, 4, 4);
    // The stencil, a bit worn.
    g.font = `bold 44px ${STENCIL}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = 'rgba(30,28,24,0.85)';
    g.fillText(label, 64, 66);
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 40; i++) g.fillRect(30 + rand() * 68, 44 + rand() * 44, 2, 2);
    g.globalCompositeOperation = 'destination-over';
    g.fillStyle = wood;
    g.fillRect(0, 0, 128, 128);
  });
}

export interface CrateSpec {
  x: number;
  z: number;
  /** Stacked on top of what's below it at (x, z): its bottom. */
  y?: number;
  size: [w: number, h: number, d: number];
  label: string;
  rotY?: number;
  /** Paler or darker wood. */
  wood?: string;
}

/** A pile of crates, stencilled with numbers. Each texture is made once per label and wood. */
export function crates(specs: CrateSpec[]): THREE.Group {
  const g = new THREE.Group();
  const mats = new Map<string, THREE.Material>();
  for (const c of specs) {
    const wood = c.wood ?? WOOD;
    const key = `${c.label}|${wood}`;
    let mat = mats.get(key);
    if (!mat) {
      mat = painted(crateTexture(c.label, wood));
      mats.set(key, mat);
    }
    const [w, h, d] = c.size;
    const box = mesh(new THREE.BoxGeometry(w, h, d), mat, c.x, (c.y ?? 0) + h / 2, c.z);
    box.rotation.y = c.rotY ?? 0;
    g.add(box);
  }
  return g;
}

const DRUM = { r: 0.29, h: 0.88 } as const;

/** An oil drum: ribbed steel, a lid with its bung, and a painted band. */
export function drum(color: string, band = '#e9c46a'): THREE.Group {
  const g = new THREE.Group();
  const paint = toon(color);
  g.add(mesh(new THREE.CylinderGeometry(DRUM.r, DRUM.r, DRUM.h, 18), paint, 0, DRUM.h / 2, 0));
  for (const y of [0.04, 0.3, 0.58, DRUM.h - 0.02]) g.add(mesh(new THREE.CylinderGeometry(DRUM.r + 0.012, DRUM.r + 0.012, 0.035, 18), y > 0.1 && y < 0.8 ? toon(band) : toon(STEEL_DARK), 0, y, 0, false));
  g.add(mesh(new THREE.CylinderGeometry(DRUM.r - 0.02, DRUM.r - 0.02, 0.02, 18), toon(new THREE.Color(color).multiplyScalar(0.8)), 0, DRUM.h + 0.005, 0, false));
  g.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 8), toon(STEEL_DARK), 0.15, DRUM.h + 0.02, 0.05, false));
  return g;
}

/** A jerrycan: a slab with the X pressed into its sides, a three-bar handle and a spout. */
export function jerrycan(color: string): THREE.Group {
  const g = new THREE.Group();
  const paint = toon(color);
  const dark = toon(new THREE.Color(color).multiplyScalar(0.7));
  const W = 0.36;
  const H = 0.46;
  const D = 0.17;
  g.add(mesh(new THREE.BoxGeometry(W, H, D), paint, 0, H / 2, 0));
  for (const s of [-1, 1])
    for (const a of [-1, 1]) {
      const x = mesh(new THREE.BoxGeometry(0.035, Math.hypot(W, H) * 0.78, 0.01), dark, 0, H / 2 - 0.02, s * (D / 2 + 0.003), false);
      x.rotation.z = a * Math.atan2(W, H);
      g.add(x);
    }
  for (const x of [-0.1, 0, 0.1]) g.add(mesh(new THREE.BoxGeometry(0.03, 0.07, 0.03), dark, x, H + 0.035, 0, false));
  g.add(mesh(new THREE.BoxGeometry(0.26, 0.03, 0.035), dark, 0, H + 0.075, 0, false));
  const spout = mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.07, 8), toon(STEEL_DARK), W / 2 - 0.05, H + 0.03, 0, false);
  spout.rotation.z = -0.5;
  g.add(spout);
  return g;
}

/**
 * A stack of olive steel tins with a latch and a carry handle on each lid, within 0.3 of its middle.
 */
export function tins(seed: number): THREE.Group {
  const g = new THREE.Group();
  const rand = seeded(seed);
  const paint = toon(OLIVE);
  const dark = toon(new THREE.Color(OLIVE).multiplyScalar(0.7));
  const latch = toon(STEEL_DARK);
  const band = toon('#d9d2b6');
  let y = 0;
  const n = 2 + Math.floor(rand() * 2);
  for (let i = 0; i < n; i++) {
    const w = 0.5 - i * 0.05;
    const h = 0.2 - i * 0.02;
    const d = 0.26;
    const box = new THREE.Group();
    box.add(mesh(new THREE.BoxGeometry(w, h, d), paint, 0, h / 2, 0));
    box.add(mesh(new THREE.BoxGeometry(w + 0.012, 0.03, d + 0.012), dark, 0, h - 0.015, 0, false));
    box.add(mesh(new THREE.BoxGeometry(0.05, 0.08, 0.02), latch, 0, h - 0.04, d / 2 + 0.01, false));
    box.add(mesh(new THREE.BoxGeometry(0.12, 0.03, 0.005), band, -w / 4, h / 2, d / 2 + 0.003, false));
    const handle = mesh(new THREE.TorusGeometry(0.05, 0.008, 4, 10, Math.PI), latch, 0, h, 0, false);
    handle.rotation.x = -Math.PI / 2 + 0.25;
    box.add(handle);
    box.position.y = y;
    box.rotation.y = (rand() - 0.5) * 0.35;
    g.add(box);
    y += h;
  }
  return g;
}

/**
 * A fire point: a red extinguisher with its hose and gauge on a steel foot plate, and a little red
 * post with a white sign beside it, all within 0.3 of the middle.
 */
export function extinguisher(): THREE.Group {
  const g = new THREE.Group();
  const red = toon('#c0392b');
  const black = toon('#2a2a2a');
  g.add(mesh(new THREE.BoxGeometry(0.42, 0.03, 0.42), toon(STEEL_DARK), 0, 0.015, 0));
  // The bottle, its shoulder, the valve and handle, the hose down the side and the gauge.
  g.add(mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.5, 14), red, -0.05, 0.28, 0.02));
  g.add(mesh(new THREE.SphereGeometry(0.09, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), red, -0.05, 0.53, 0.02, false));
  g.add(mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.07, 8), black, -0.05, 0.64, 0.02, false));
  g.add(mesh(new THREE.BoxGeometry(0.16, 0.02, 0.035), black, -0.03, 0.68, 0.02, false));
  g.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.012, 10).rotateX(Math.PI / 2), toon('#f1f1f1'), -0.05, 0.6, 0.1, false));
  g.add(rod(vec(0.0, 0.64, 0.02), vec(0.06, 0.2, 0.06), 0.014, black));
  g.add(mesh(new THREE.BoxGeometry(0.07, 0.06, 0.005), toon('#f1f1f1'), -0.05, 0.32, 0.112, false));
  // The post, with its sign.
  g.add(mesh(new THREE.BoxGeometry(0.04, 1.1, 0.04), red, 0.18, 0.55, -0.18));
  g.add(mesh(new THREE.BoxGeometry(0.22, 0.22, 0.02), toon('#f1f1f1'), 0.18, 1.0, -0.15, false));
  g.add(mesh(new THREE.BoxGeometry(0.16, 0.16, 0.022), red, 0.18, 1.0, -0.15, false));
  return g;
}

/**
 * A sandbag wall `length` long and `rows` high along x, from x = 0, its back against z = 0: lumpy
 * bags in a brick pattern, each a slightly different sandy shade and size.
 */
export function sandbags(length: number, rows: number, seed: number): THREE.Group {
  const g = new THREE.Group();
  const rand = seeded(seed);
  const shades = ['#c2a878', '#b39a6b', '#cdb688', '#a88f61'].map((c) => toon(c));
  const tie = toon('#8a7350');
  const BAG = { l: 0.52, h: 0.22, d: 0.34 };
  // A pillow: a sphere pushed out toward a box, so the bags sit flat on each other.
  const geo = new THREE.SphereGeometry(1, 12, 8);
  const p = geo.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    p.setXYZ(i, Math.sign(v.x) * Math.abs(v.x) ** 0.45, Math.sign(v.y) * Math.abs(v.y) ** 0.8, Math.sign(v.z) * Math.abs(v.z) ** 0.55);
  }
  geo.computeVertexNormals();
  for (let row = 0; row < rows; row++) {
    const inset = row * 0.03;
    const off = row % 2 ? BAG.l / 2 : 0;
    const n = Math.max(1, Math.round((length - off) / BAG.l));
    const step = (length - off) / n;
    for (let i = 0; i < n; i++) {
      const x = off + (i + 0.5) * step;
      const sx = (step / 2) * (0.96 + rand() * 0.06);
      const sy = (BAG.h / 2) * (0.9 + rand() * 0.15);
      const bag = mesh(geo, shades[Math.floor(rand() * shades.length)], x + (rand() - 0.5) * 0.03, sy + row * (BAG.h - 0.035), BAG.d / 2 + inset + (rand() - 0.5) * 0.03);
      bag.scale.set(sx, sy, (BAG.d / 2) * (0.92 + rand() * 0.1));
      bag.rotation.y = (rand() - 0.5) * 0.14;
      bag.rotation.z = (rand() - 0.5) * 0.06;
      g.add(bag);
      // The tied-off end of every other bag.
      if (rand() < 0.5) g.add(mesh(new THREE.SphereGeometry(0.04, 6, 4), tie, x + sx * 0.95, bag.position.y, bag.position.z + 0.03, false));
    }
  }
  return g;
}
