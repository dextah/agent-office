import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { MapPlan } from '../../../shared/maps';
import { boxFootprint } from '../../../shared/maps/props';
import type { Gong } from '../../features/gong/world';
import type { Collider, DeskView, Interactable } from '../types';
import { mesh, toon, toonUnique } from '../toon';
import { lit, shade } from '../station/kit';
import { cloth, concrete, hazardStripes, leather, planks, steelPlate } from './textures';

// What every part of the bunker is built with: its sizes, the Kit the builder hands each part, the
// materials in the map's colors, and how a part says what's in the way.

/** The most lamps that light the hall for real (the rest just glow). */
export const MAX_LIGHTS = 8;
export const TABLE_TOP = 0.78;
export const BENCH_TOP = 0.45;
/** How much wall one tile of the poured concrete covers, and floor one of the slab (m). */
export const POUR = 4;
export const SLAB = 6;

/** What the builder hands each part: where to put meshes, what's in the way, and what moves. */
export interface Kit {
  plan: MapPlan;
  pal: Palette;
  /** The top of whatever the floor is at (x, z): the step up to the desk, or the floor. */
  floorAt(x: number, z: number): number;
  group: THREE.Group;
  /** Baked into a mesh per material at the end (see bake): whatever never moves and can't be used. */
  still: THREE.Group;
  colliders: Collider[];
  interactables: Interactable[];
  mats: Mats;
  height: number;
  /** Every seat by id, as it's built. */
  desks: Map<string, DeskView>;
  lights: THREE.PointLight[];
  /** What moves, each frame: `t` seconds in, `dt` since the last. */
  moving: ((t: number, dt: number) => void)[];
  gong?: Gong;
}

export interface Palette {
  concrete: string;
  floor: string;
  steel: string;
  wood: string;
  hazard: string;
}

export interface Mats {
  /** Pictures: poured concrete, planks, riveted plate, warning stripes, leather and canvas. */
  concrete: THREE.Material;
  planks: THREE.Material;
  plate: THREE.Material;
  plateDark: THREE.Material;
  hazard: THREE.Material;
  leather: THREE.Material;
  canvas: THREE.Material;
  /** Plain: the ribs' and frames' steel, light and dark, bolts and cable, olive paint, wood and brass. */
  steel: THREE.Material;
  steelDark: THREE.Material;
  black: THREE.Material;
  olive: THREE.Material;
  oliveDark: THREE.Material;
  wood: THREE.Material;
  woodDark: THREE.Material;
  brass: THREE.Material;
  enamel: THREE.Material;
  red: THREE.Material;
  /** A bulb, and a fluorescent tube. */
  bulb: THREE.MeshBasicMaterial;
  tube: THREE.MeshBasicMaterial;
  /** The painted band round the walls, in the floor's color, so each project's bunker is its own. */
  accent: THREE.MeshToonMaterial;
}

/** A toon material with a picture on it. `flat`: with no cartoon outline round it, as big walls and floors have none. */
export function painted(map: THREE.Texture, flat = false): THREE.MeshToonMaterial {
  const m = toonUnique('#ffffff');
  m.map = map;
  if (flat) m.userData.outlineParameters = { visible: false };
  return m;
}

export function materials(pal: Palette): Mats {
  return {
    concrete: painted(concrete(pal.concrete, 7), true),
    planks: painted(planks(pal.wood, 1)),
    plate: painted(steelPlate(pal.steel, 3)),
    plateDark: painted(steelPlate(shade(pal.steel, -0.12), 9)),
    hazard: painted(hazardStripes(pal.hazard), true),
    leather: painted(leather('#6b3d24', 11)),
    canvas: painted(cloth('#5d6b3a', 5)),
    steel: toon(pal.steel),
    steelDark: toon(shade(pal.steel, -0.11)),
    black: toon('#1f2220'),
    olive: toon('#5d6b3a'),
    oliveDark: toon('#47532b'),
    wood: toon(pal.wood),
    woodDark: toon(shade(pal.wood, -0.12)),
    brass: toon('#b08d3c'),
    enamel: toon('#ece6d6'),
    red: toon('#b23a2c'),
    bulb: lit('#ffd58a'),
    tube: lit('#eef8ff'),
    accent: toonUnique('#c9a227'),
  };
}

/** A box whose picture tiles every `tile` meters on each face, so a long one doesn't stretch it. */
export function meterBox(w: number, h: number, d: number, tile: number): THREE.BoxGeometry {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.getAttribute('uv');
  // BoxGeometry's faces are +x, -x, +y, -y, +z, -z, four corners each.
  const sizes = [
    [d, h],
    [d, h],
    [w, d],
    [w, d],
    [w, h],
    [w, h],
  ];
  sizes.forEach(([across, up], f) => {
    for (let k = f * 4; k < f * 4 + 4; k++) uv.setXY(k, (uv.getX(k) * across) / tile, (uv.getY(k) * up) / tile);
  });
  return geo;
}

/** A strip of warning stripes `w` long and `h` high, facing +z: the stripes as wide however long it is. */
export function stripes(w: number, h: number): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(w, h);
  const uv = geo.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * (w / (h * 4)));
  return geo;
}

/**
 * Everything under `root` as one mesh per material (two, if only some of it casts a shadow), keeping
 * the pictures' coordinates, which toon.ts's mergeByMaterial drops.
 */
export function bake(root: THREE.Object3D): THREE.Group {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const by = new Map<string, { mat: THREE.Material; cast: boolean; geos: THREE.BufferGeometry[] }>();
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') geo.deleteAttribute(k);
    if (!geo.getAttribute('uv')) geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(geo.getAttribute('position').count * 2), 2));
    geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
    const mat = m.material as THREE.Material;
    const key = `${mat.uuid}${m.castShadow}`;
    let entry = by.get(key);
    if (!entry) by.set(key, (entry = { mat, cast: m.castShadow, geos: [] }));
    entry.geos.push(geo);
    m.geometry.dispose();
  });
  const out = new THREE.Group();
  for (const { mat, cast, geos } of by.values()) {
    out.add(mesh(mergeGeometries(geos)!, mat, 0, 0, 0, cast));
    for (const g of geos) g.dispose();
  }
  return out;
}

/** A straight bar of round tube from `a` to `b`. */
export function rod(a: THREE.Vector3, b: THREE.Vector3, r: number, mat: THREE.Material, shadow = false): THREE.Mesh {
  const m = mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(b), 6), mat, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, shadow);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  return m;
}

export const vec = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Something `w` by `d` at (x, z), turned `rotY`, standing `top` high: in the way (see Collider). */
export function collide(kit: Kit, x: number, z: number, w: number, d: number, rotY: number, top: number) {
  const [minX, maxX, minZ, maxZ] = boxFootprint(x, z, w, d, rotY);
  kit.colliders.push({ minX, maxX, minZ, maxZ, top });
}
