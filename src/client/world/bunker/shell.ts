import * as THREE from 'three';
import { HATCH, HULL, type WallSide } from '../../../shared/maps';
import type { Pt } from '../../../shared/nav';
import { mesh } from '../toon';
import { Batch, placed, shade, tileBox } from '../station/kit';
import { wallFrame } from '../station/shell';
import { POUR, SLAB, meterBox, painted, stripes, type Kit } from './kit';
import { concrete, slab, stencil } from './textures';

// The bunker's shell: the slab, four walls of poured concrete with warning stripes along the foot of
// them, the ceiling vaulted down into the long walls, and the blast door that's the only way in, with
// a length of tunnel beyond it.
//
// After the shell of the bunker in Panzerplatte's fork of the office (github.com/Panzerplatte/agent-office,
// src/client/world/bunker/shellparts/, MIT), built from a map's plan here.

const SIDES: readonly WallSide[] = ['west', 'east', 'north', 'south'];
/** How high the warning stripes along the foot of the walls are, and where the painted band over them is. */
const STRIPE = 0.3;
const BAND = { y: 1.12, height: 0.12 } as const;
/** How far down the walls the vault springs from, and how far in it reaches, for a hall `h` high. */
export const vaultOf = (h: number) => ({ rise: Math.min(1.6, h * 0.17), reach: Math.min(2.4, h * 0.27) });

/** A point on the vault's curve, `k` of the way from the wall (0) to the ceiling (1), `inset` in from it: how far out from the wall, and how high. */
export function vaultPoint(h: number, k: number, inset = 0): [out: number, y: number] {
  const { rise, reach } = vaultOf(h);
  const a = (k * Math.PI) / 2;
  const n = Math.hypot(rise * Math.cos(a), reach * Math.sin(a)) || 1;
  return [reach * (1 - Math.cos(a)) + ((rise * Math.cos(a)) / n) * inset, h - rise + rise * Math.sin(a) - ((reach * Math.sin(a)) / n) * inset];
}

/** The curved concrete between a long wall (`side` -1 is the west one) and the ceiling, from end to end of the hall. */
function cove(kit: Kit, side: -1 | 1): THREE.BufferGeometry {
  const { bounds: b, height: h } = kit.plan;
  const wall = side < 0 ? b.minX : b.maxX;
  const N = 10;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  let arc = 0;
  let prev = vaultPoint(h, 0);
  for (let i = 0; i <= N; i++) {
    const p = vaultPoint(h, i / N);
    arc += Math.hypot(p[0] - prev[0], p[1] - prev[1]);
    prev = p;
    for (const z of [b.minZ, b.maxZ]) {
      pos.push(wall - side * p[0], p[1], z);
      uv.push(z / POUR, (h - vaultOf(h).rise + arc) / POUR);
    }
    if (i === N) break;
    const a = i * 2;
    // Facing down into the hall.
    if (side < 0) idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    else idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** The slab's front, seen from inside (+z): riveted plate, bars across it, a wheel to turn, and its number. */
function blastDoor(kit: Kit, w: number, h: number): THREE.Group {
  const { plate, plateDark, hazard, steelDark, black, red } = kit.mats;
  const T = 0.3;
  const g = new THREE.Group();
  g.add(mesh(meterBox(w, h, T, 1.2), plate, 0, h / 2, 0));
  for (const s of [-1, 1]) {
    const face = placed(0, 0, (s * T) / 2, s < 0 ? Math.PI : 0);
    const band = mesh(stripes(w - 0.06, 0.34), hazard, 0, 0.23, 0.004, false);
    face.add(band);
    for (const y of [0.62, 1.32, h - 0.4]) face.add(mesh(meterBox(w - 0.12, 0.13, 0.06, 1.2), plateDark, 0, y, 0.03, false));
    // The bolts that hold it shut, either side.
    for (const sx of [-1, 1]) for (const y of [0.97, 1.68, 2.35]) face.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.34, 10).rotateZ(Math.PI / 2), steelDark, sx * (w / 2 - 0.24), y, 0.05, false));
    // The wheel that draws them.
    face.add(mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.08, 12).rotateX(Math.PI / 2), black, 0, 1.72, 0.04, false));
    face.add(mesh(new THREE.TorusGeometry(0.34, 0.035, 8, 28), red, 0, 1.72, 0.085, false));
    for (let i = 0; i < 3; i++) face.add(mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.66, 6).rotateZ((i * Math.PI) / 3), red, 0, 1.72, 0.08, false));
    const number = mesh(new THREE.PlaneGeometry(0.78, 0.29), painted(stencil('B-02', { bg: '#c9a227', color: '#1d1c19', w: 256, h: 96 }), true), 0.68, 2.3, 0.006, false);
    face.add(number);
    g.add(face);
  }
  return g;
}

/**
 * Puts up the shell. Returns where the way in is, which way is out through it, and how to work the
 * blast door (0 shut, 1 open).
 */
export function buildShell(kit: Kit): { doorAt: THREE.Vector3; out: Pt; lift(open: number): void } {
  const { plan, group, still, mats, pal } = kit;
  const b = plan.bounds;
  const H = plan.height;
  const T = HULL;
  const W = b.maxX - b.minX;
  const L = b.maxZ - b.minZ;
  const cx = (b.minX + b.maxX) / 2;
  const cz = (b.minZ + b.maxZ) / 2;
  const way = (plan.openings ?? []).find((o) => o.kind === 'door')!;
  const pieces = new Batch();

  // The slab, the ceiling and the vault. None of it throws a shadow: the light's from the lamps, under it.
  const floor = painted(slab(pal.floor), true);
  const vault = painted(concrete(shade(pal.concrete, -0.04), 19), true);
  pieces.add(tileBox(W + 2 * T, T, L + 2 * T, SLAB, { x: cx, y: -T / 2, z: cz }), floor);
  pieces.add(tileBox(W + 2 * T, T, L + 2 * T, POUR, { x: cx, y: H + T / 2, z: cz }), vault);
  kit.colliders.push({ minX: b.minX - 8, maxX: b.maxX + 8, minZ: b.minZ - 8, maxZ: b.maxZ + 8, top: 0 });

  for (const side of SIDES) {
    const f = wallFrame(b, side);
    const [lo, hi] = f.alongX ? [b.minX, b.maxX] : [b.minZ - T, b.maxZ + T];
    const piece = (u0: number, u1: number, y0: number, y1: number) => {
      const [x, z] = f.at((u0 + u1) / 2, T / 2);
      const [w, d] = f.alongX ? [u1 - u0, T] : [T, u1 - u0];
      pieces.add(tileBox(w, y1 - y0, d, POUR, { x, y: (y0 + y1) / 2, z }), mats.concrete);
    };
    // The stripes and the painted band, on the inside face, with nothing across the way in.
    const trim = (u0: number, u1: number) => {
      const [x, z] = f.at((u0 + u1) / 2, -0.01);
      const face = placed(x, 0, z, f.rotY + Math.PI);
      face.add(mesh(stripes(u1 - u0, STRIPE), mats.hazard, 0, STRIPE / 2, 0, false));
      face.add(mesh(new THREE.PlaneGeometry(u1 - u0, BAND.height), mats.accent, 0, BAND.y, 0, false));
      still.add(face);
    };
    const [a, z] = f.alongX ? [b.minX, b.maxX] : [b.minZ, b.maxZ];
    if (way.wall === side) {
      const [d0, d1] = [way.u - way.width / 2, way.u + way.width / 2];
      piece(lo, d0, 0, H);
      piece(d1, hi, 0, H);
      piece(d0, d1, way.height, H);
      trim(a, d0 - 0.3);
      trim(d1 + 0.3, z);
    } else {
      piece(lo, hi, 0, H);
      trim(a, z);
    }
    // You stay inside: the way in is the workers' to go through.
    const [x0, z0] = f.at(lo, 0);
    const [x1, z1] = f.at(hi, T);
    kit.colliders.push({ minX: Math.min(x0, x1), maxX: Math.max(x0, x1), minZ: Math.min(z0, z1), maxZ: Math.max(z0, z1), top: 99, fence: true });
  }
  for (const side of [-1, 1] as const) pieces.add(cove(kit, side), vault);
  group.add(pieces.build(false));

  // The way in, in a frame whose +z is into the hall: steel jambs with stripes up them, and the blast
  // door, which goes up into the wall over it.
  const f = wallFrame(b, way.wall);
  const [dx, dz] = f.at(way.u, 0);
  const w = HATCH.width;
  const h = HATCH.height;
  const frame = placed(dx, 0, dz, f.rotY + Math.PI);
  const deep = T + 0.24;
  const J = 0.32;
  for (const sx of [-1, 1]) {
    frame.add(mesh(meterBox(J, h + J, deep, 1.2), mats.plateDark, sx * (w / 2 + J / 2 - 0.04), (h + J) / 2, -T / 2));
    const stripe = mesh(stripes(h - 0.1, J - 0.1).rotateZ(Math.PI / 2), mats.hazard, sx * (w / 2 + J / 2 - 0.02), h / 2 + 0.05, deep / 2 - T / 2 + 0.004, false);
    frame.add(stripe);
  }
  frame.add(mesh(meterBox(w + 2 * J - 0.08, J, deep, 1.2), mats.plateDark, 0, h + J / 2 - 0.04, -T / 2));
  frame.add(mesh(new THREE.BoxGeometry(w, 0.02, deep), mats.steelDark, 0, 0.01, -T / 2, false));
  still.add(frame);
  // A red lamp either side of the head, turning while the door's moving.
  const beacon = new THREE.MeshBasicMaterial({ color: '#4a1410', toneMapped: false });
  for (const sx of [-1, 1]) {
    const lamp = placed(dx, 0, dz, f.rotY + Math.PI);
    lamp.add(mesh(new THREE.SphereGeometry(0.09, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2), beacon, sx * (w / 2 + 0.12), h + 0.12, deep / 2 - T / 2 + 0.01, false));
    group.add(lamp);
  }
  const door = placed(dx, 0, dz, f.rotY + Math.PI);
  const leaf = blastDoor(kit, w - 0.06, h);
  leaf.position.z = -0.28;
  door.add(leaf);
  group.add(door);

  // The tunnel beyond: somewhere for workers to walk off to, and come in from, a bulkhead lamp down each side.
  const len = 6;
  const tunnel = placed(dx, 0, dz, f.rotY);
  tunnel.add(mesh(meterBox(w + 0.8, 0.2, len, POUR), mats.concrete, 0, -0.1, T + len / 2, false));
  tunnel.add(mesh(meterBox(w + 0.8, 0.2, len, POUR), mats.concrete, 0, h + 0.5, T + len / 2, false));
  tunnel.add(mesh(meterBox(w + 0.8, h + 0.6, 0.2, POUR), mats.concrete, 0, (h + 0.4) / 2, T + len + 0.1, false));
  for (const sx of [-1, 1]) {
    tunnel.add(mesh(meterBox(0.2, h + 0.6, len, POUR), mats.concrete, sx * (w / 2 + 0.3), (h + 0.4) / 2, T + len / 2, false));
    for (const z of [1.6, 4.4]) {
      tunnel.add(mesh(new THREE.BoxGeometry(0.06, 0.2, 0.36), mats.steelDark, sx * (w / 2 + 0.17), 2.4, T + z, false));
      tunnel.add(mesh(new THREE.BoxGeometry(0.06, 0.12, 0.28), mats.bulb, sx * (w / 2 + 0.13), 2.4, T + z, false));
    }
  }
  const back = placed(0, 1.5, T + len - 0.02, Math.PI);
  back.add(mesh(new THREE.PlaneGeometry(1.5, 0.42), painted(stencil('SURFACE ↑'), true), 0, 0.5, 0, false));
  tunnel.add(back);
  still.add(tunnel);

  let last = 0;
  return {
    doorAt: new THREE.Vector3(dx, 0, dz),
    out: f.out,
    lift(open) {
      leaf.position.y = open * open * (3 - 2 * open) * (h - 0.06);
      beacon.color.set(open !== last && open > 0 && open < 1 && Math.floor(open * 8) % 2 ? '#ff4a32' : open > 0 ? '#c4301f' : '#4a1410');
      last = open;
    },
  };
}
