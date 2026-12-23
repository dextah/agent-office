import * as THREE from 'three';
import type { PropConfig } from '../../../shared/maps';
import { BUNKER_SIZE, type BunkerPropKind } from '../../../shared/maps/bunker-props';
import { buildGong } from '../../features/gong/world';
import type { Interactable } from '../types';
import { mesh, textPlane } from '../toon';
import { placed } from '../station/kit';
import { crates, drum, extinguisher, jerrycan, sandbags, tins } from './clutter';
import { TABLE_TOP, collide, meterBox, painted, rod, stripes, vec, type Kit } from './kit';
import { duct, fan, lamp, pipes, rib, tray, tube } from './overhead';
import { neonSign, radio, wallMap, warningSign } from './signs';
import { paintedLine, shutterSlats } from './textures';
import { workshop } from './workshop';

// The props a bunker-style map places (see shared/maps/bunker-props.ts), each put up by its entry in
// PROPS. How the bigger families are built is beside this: overhead.ts, clutter.ts, signs.ts, workshop.ts.

/** A group at a prop's spot, turned its way: `y` up, or on whatever's underfoot there (the step up to the desk). */
const at = (kit: Kit, p: PropConfig, y = kit.floorAt(p.x, p.z)) => placed(p.x, y, p.z, p.rotY ?? 0);

/** Stands `model` where a prop is, its back `depth / 2` behind its middle, `size` in the way and `top` high. */
function stand(kit: Kit, p: PropConfig, model: THREE.Object3D, size: { width: number; depth: number }, top: number) {
  const s = p.scale ?? 1;
  const g = at(kit, p);
  g.scale.setScalar(s);
  model.position.z -= size.depth / 2;
  g.add(model);
  kit.still.add(g);
  collide(kit, p.x, p.z, size.width * s, size.depth * s, p.rotY ?? 0, g.position.y + top * s);
}

/** Stands something round where a prop is. */
function plant(kit: Kit, p: PropConfig, model: THREE.Object3D, r: number, top: number) {
  const s = p.scale ?? 1;
  const g = at(kit, p);
  g.scale.setScalar(s);
  g.add(model);
  kit.still.add(g);
  collide(kit, p.x, p.z, 2 * r * s, 2 * r * s, 0, g.position.y + top * s);
}

/** Hangs `model` (its wall behind it at z = 0) on a wall, its middle `y` up. */
const hang = (kit: Kit, p: PropConfig, model: THREE.Object3D, into = kit.still) => {
  const g = at(kit, p, p.y ?? 2.6);
  g.add(model);
  into.add(g);
};

/** A steel shutter rolled down out of its box, padlocked, warning stripes on its bottom bar. */
function shutter(kit: Kit, p: PropConfig) {
  const w = p.width ?? BUNKER_SIZE.shutter.width;
  const h = p.height ?? BUNKER_SIZE.shutter.height;
  const { steelDark, black, hazard, plateDark } = kit.mats;
  const g = at(kit, p, p.y ?? 0);
  const slats = new THREE.PlaneGeometry(w, h);
  const uv = slats.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / 1.2, (uv.getY(i) * h) / 1.2);
  g.add(mesh(slats, painted(shutterSlats(), true), 0, h / 2, 0.03, false));
  g.add(mesh(meterBox(w + 0.2, 0.3, 0.26, 1.2), plateDark, 0, h + 0.15, 0.13, false));
  for (const s of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.1, h, 0.12), steelDark, s * (w / 2 + 0.04), h / 2, 0.06, false));
  g.add(mesh(new THREE.BoxGeometry(w, 0.12, 0.08), steelDark, 0, 0.06, 0.06, false));
  g.add(mesh(stripes(w - 0.04, 0.09), hazard, 0, 0.06, 0.103, false));
  g.add(mesh(new THREE.BoxGeometry(0.1, 0.12, 0.05), black, w * 0.3, 0.2, 0.08, false));
  kit.still.add(g);
}

/** Lines painted on the floor: a picture `w` by `l`, just off it. */
function paint(kit: Kit, p: PropConfig, geo: THREE.PlaneGeometry, mat: THREE.Material) {
  const g = at(kit, p);
  g.add(mesh(geo.rotateX(-Math.PI / 2), mat, 0, 0.012, 0, false));
  kit.still.add(g);
}

function line(kit: Kit, p: PropConfig) {
  const l = p.length ?? 6;
  const geo = new THREE.PlaneGeometry(l, p.width ?? 0.12).rotateZ(Math.PI / 2);
  const uv = geo.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) * l) / 3);
  const mat = painted(paintedLine(p.color ?? kit.pal.hazard), true);
  mat.transparent = true;
  mat.depthWrite = false;
  paint(kit, p, geo as THREE.PlaneGeometry, mat);
}

/** An officer's steel desk: a pedestal of drawers each end, a leather top, a field telephone, a lamp and papers on it. */
function desk(kit: Kit, p: PropConfig) {
  const w = p.width ?? BUNKER_SIZE.desk.width;
  const d = BUNKER_SIZE.desk.depth;
  const { plateDark, olive, oliveDark, steel, steelDark, leather, black, brass, bulb, enamel, hazard } = kit.mats;
  const g = at(kit, p);
  g.add(mesh(new THREE.BoxGeometry(w, 0.07, d), olive, 0, 0.78, 0));
  g.add(mesh(meterBox(w - 0.3, 0.012, d - 0.2, 1), leather, 0, 0.82, -0.02, false));
  for (const sx of [-1, 1]) {
    g.add(mesh(new THREE.BoxGeometry(0.62, 0.745, d - 0.1), oliveDark, sx * (w / 2 - 0.36), 0.372, 0));
    for (const y of [0.18, 0.4, 0.62]) g.add(mesh(new THREE.BoxGeometry(0.2, 0.03, 0.03), steel, sx * (w / 2 - 0.36), y, -d / 2 + 0.04, false));
  }
  // Its front, toward whoever's in line: riveted plate, stripes along the foot of it.
  g.add(mesh(meterBox(w - 0.06, 0.7, 0.05, 1.1), plateDark, 0, 0.39, d / 2 - 0.04));
  g.add(mesh(stripes(w - 0.1, 0.12), hazard, 0, 0.12, d / 2 - 0.012, false));
  // The telephone, a pile of papers under a mug, and a lamp, out at the ends.
  const phone = placed(-w / 2 + 0.36, 0.815, 0, 0.3);
  phone.add(mesh(new THREE.BoxGeometry(0.26, 0.12, 0.2), black, 0, 0.06, 0));
  phone.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.28, 8).rotateZ(Math.PI / 2), black, 0, 0.15, 0, false));
  for (const s of [-1, 1]) phone.add(mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.05, 10), black, s * 0.12, 0.135, 0, false));
  phone.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.015, 12).rotateX(Math.PI / 2), brass, 0, 0.06, -0.105, false));
  g.add(phone);
  for (const [i, turn] of [0.1, -0.12, 0.03].entries()) {
    const sheet = mesh(new THREE.BoxGeometry(0.22, 0.006, 0.3), enamel, w / 2 - 0.85, 0.822 + i * 0.007, 0, false);
    sheet.rotation.y = turn;
    g.add(sheet);
  }
  const light = placed(w / 2 - 0.3, 0.815, 0.12);
  light.add(mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.025, 14), steelDark, 0, 0.012, 0, false));
  light.add(rod(vec(0, 0, 0), vec(0.03, 0.32, 0.03), 0.012, brass));
  light.add(rod(vec(0.03, 0.32, 0.03), vec(-0.12, 0.42, -0.12), 0.012, brass));
  light.add(mesh(new THREE.ConeGeometry(0.1, 0.11, 14), olive, -0.12, 0.4, -0.12, false));
  light.add(mesh(new THREE.SphereGeometry(0.045, 8, 6), bulb, -0.12, 0.34, -0.12, false));
  g.add(light);
  kit.still.add(g);
  collide(kit, p.x, p.z, w, d, p.rotY ?? 0, g.position.y + 0.82);
}

/** A camp stove on a plank counter against a wall, a pot of coffee on it: a mug perks you up, like the office's coffee. */
function stove(kit: Kit, p: PropConfig): Interactable {
  const s = p.scale ?? 1;
  const { width: w, depth: d } = BUNKER_SIZE.stove;
  const { planks, steelDark, wood, woodDark, olive, enamel, black, steel, red, brass } = kit.mats;
  const g = at(kit, p);
  g.scale.setScalar(s);
  g.add(mesh(meterBox(w, 0.08, d, 1.6), planks, 0, 0.9, 0));
  for (const x of [-w / 2 + 0.08, w / 2 - 0.08]) for (const z of [-d / 2 + 0.08, d / 2 - 0.08]) g.add(mesh(new THREE.BoxGeometry(0.07, 0.86, 0.07), steelDark, x, 0.43, z, false));
  g.add(mesh(new THREE.BoxGeometry(w - 0.1, 0.04, d - 0.1), steelDark, 0, 0.22, 0, false));
  for (const [x, cw] of [
    [-0.65, 0.8],
    [0.45, 1],
  ]) {
    g.add(mesh(new THREE.BoxGeometry(cw, 0.36, d - 0.2), wood, x, 0.42, 0, false));
    for (const y of [0.32, 0.52]) g.add(mesh(new THREE.BoxGeometry(cw + 0.02, 0.05, d - 0.18), woodDark, x, y, 0, false));
  }
  // The stove, its lid up behind it, and the pot.
  const cook = placed(-0.35, 0.94, 0);
  cook.add(mesh(new THREE.BoxGeometry(0.7, 0.12, 0.44), olive, 0, 0.06, 0));
  cook.add(mesh(new THREE.BoxGeometry(0.7, 0.34, 0.02), olive, 0, 0.27, -0.22, false));
  for (const x of [-0.17, 0.17]) cook.add(mesh(new THREE.TorusGeometry(0.09, 0.012, 4, 14).rotateX(Math.PI / 2), black, x, 0.13, 0, false));
  cook.add(mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.32, 14), steel, -0.17, 0.3, 0));
  cook.add(mesh(new THREE.SphereGeometry(0.045, 8, 6), brass, -0.17, 0.48, 0, false));
  cook.add(rod(vec(-0.1, 0.32, 0.03), vec(-0.02, 0.43, 0.08), 0.016, steel));
  cook.add(mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.14, 12), enamel, 0.17, 0.21, 0, false));
  cook.add(mesh(new THREE.SphereGeometry(0.03, 6, 5), red, 0.3, 0.06, 0.225, false));
  g.add(cook);
  for (let i = 0; i < 3; i++) g.add(mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.1, 10), enamel, 0.35 + i * 0.17, 0.99, 0.12 - (i % 2) * 0.1, false));
  const back = placed(0, 0, -d / 2 + 0.04);
  const sign = textPlane('☕ Field kitchen', { bg: '#2f3a2c', color: '#f2e6c4', border: '#c9a227', size: 48 });
  sign.scale.multiplyScalar(0.8);
  sign.position.set(0, 1.85, 0.02);
  back.add(sign);
  g.add(back);
  kit.group.add(g);
  const r = p.rotY ?? 0;
  collide(kit, p.x, p.z, w * s, d * s, r, 99);
  const it: Interactable = { kind: 'coffee', label: '☕ Field kitchen', x: p.x + Math.sin(r) * 1.1, y: g.position.y, z: p.z + Math.cos(r) * 1.1, radius: 1.5 };
  g.userData.interact = it;
  return it;
}

/** A workbench with nothing to sit at. */
function plainTable(kit: Kit, p: PropConfig) {
  const w = p.width ?? 1.4;
  const l = p.length ?? 3;
  const g = at(kit, p);
  g.add(mesh(meterBox(l, 0.09, w, 1.6).rotateY(Math.PI / 2), kit.mats.planks, 0, TABLE_TOP - 0.045, 0));
  for (const sz of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(Math.max(0.3, w - 0.4), TABLE_TOP - 0.09, 0.1), kit.mats.steelDark, 0, (TABLE_TOP - 0.09) / 2, sz * (l / 2 - 0.35)));
  kit.still.add(g);
  collide(kit, p.x, p.z, w, l, p.rotY ?? 0, g.position.y + TABLE_TOP);
}

/** Each kind of prop, put up (every kind there is has one: see BUNKER_PROP_KINDS). */
export const PROPS: Record<BunkerPropKind, (kit: Kit, p: PropConfig) => void> = {
  rib,
  lamp,
  tube,
  pipes,
  tray,
  duct,
  fan,
  shutter,
  line,
  hazard: (kit, p) => {
    // The stripes run across whichever way it's longer.
    const [w, l] = [p.width ?? 3, p.length ?? 0.6];
    paint(kit, p, (w >= l ? stripes(w, l) : stripes(l, w).rotateZ(Math.PI / 2)) as THREE.PlaneGeometry, kit.mats.hazard);
  },
  neon: (kit, p) => {
    const sign = neonSign(p.text);
    hang(kit, p, sign.group, kit.group);
    kit.moving.push(sign.update);
  },
  map: (kit, p) => hang(kit, p, wallMap(p.width ?? BUNKER_SIZE.map.width, p.height ?? BUNKER_SIZE.map.height)),
  sign: (kit, p) => hang(kit, p, warningSign((p.text ?? 'KEEP/OUT').split('/'), p.width ?? BUNKER_SIZE.sign.width, p.height ?? BUNKER_SIZE.sign.height)),
  sandbags: (kit, p) => {
    const w = p.width ?? BUNKER_SIZE.sandbags.width;
    const rows = Math.max(1, Math.round((p.height ?? BUNKER_SIZE.sandbags.height) / 0.19));
    const bags = sandbags(w, rows, Math.round(Math.abs(p.x * 7 + p.z * 13)) + 1);
    bags.position.x = -w / 2;
    stand(kit, { ...p, scale: 1 }, bags, { width: w, depth: BUNKER_SIZE.sandbags.depth }, rows * 0.19 + 0.03);
  },
  crates: (kit, p) => {
    const pile = crates([
      { x: -0.42, z: 0.4, size: [0.9, 0.7, 0.7], label: '07' },
      { x: -0.44, y: 0.7, z: 0.38, size: [0.62, 0.48, 0.6], label: '113', rotY: -0.12, wood: '#c9a06a' },
      { x: 0.47, z: 0.4, size: [0.7, 0.66, 0.66], label: '23', rotY: 0.06, wood: '#a77b4a' },
    ]);
    stand(kit, p, pile, BUNKER_SIZE.crates, 1.18);
  },
  drum: (kit, p) => plant(kit, p, drum(p.color ?? '#56643a', '#d9d2b6'), BUNKER_SIZE.drum, 0.9),
  jerrycans: (kit, p) => {
    const pair = new THREE.Group();
    for (const [i, color] of ['#4f5d2f', '#c0392b'].entries()) {
      const can = jerrycan(color);
      can.position.set(i * 0.04, 0, 0.13 + i * 0.21);
      can.rotation.y = i * 0.2;
      pair.add(can);
    }
    stand(kit, p, pair, BUNKER_SIZE.jerrycans, 0.55);
  },
  tins: (kit, p) => plant(kit, p, tins(Math.round(Math.abs(p.x * 3 + p.z)) + 1), BUNKER_SIZE.tins, 0.55),
  extinguisher: (kit, p) => plant(kit, p, extinguisher(), BUNKER_SIZE.extinguisher, 1.1),
  workbench: (kit, p) => stand(kit, p, workshop(), BUNKER_SIZE.workbench, 99),
  radio: (kit, p) => {
    const s = p.scale ?? 1;
    const under = kit.floorAt(p.x, p.z);
    stand(kit, p, crates([{ x: 0, z: 0.35, size: [0.72, 0.66, 0.66], label: '88', wood: '#a77b4a' }]), BUNKER_SIZE.radio, 1.05);
    const set = radio();
    const g = at(kit, p, under + 0.66 * s);
    g.scale.setScalar(s);
    g.add(set.group);
    kit.group.add(g);
    kit.moving.push(set.update);
  },
  gong: (kit, p) => {
    const gong = buildGong({ x: p.x, y: kit.floorAt(p.x, p.z), z: p.z, rotY: p.rotY ?? 0 });
    kit.group.add(gong.group);
    kit.colliders.push(...gong.colliders);
    kit.interactables.push(gong.interactable);
    kit.gong = gong;
  },
  stove: (kit, p) => kit.interactables.push(stove(kit, p)),
  desk,
  table: plainTable,
};
