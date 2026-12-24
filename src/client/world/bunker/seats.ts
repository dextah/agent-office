import * as THREE from 'three';
import { KIOSK, STATION_AGENT, deskSeat, type DeskDef, type StationKind } from '../../../shared/layout';
import { BENCH_OUT, COUNCIL, THRONE_SIZE } from '../../../shared/maps';
import { boxFootprint } from '../../../shared/maps/props';
import { deskPoint } from '../../../shared/nav';
import { vacancyMarker } from '../office';
import type { DeskView, Interactable } from '../types';
import { mesh, roundedBox, textPlane } from '../toon';
import { placed, xz } from '../station/kit';
import { BENCH_TOP, TABLE_TOP, collide, meterBox, painted, rod, stripes, vec, type Kit } from './kit';
import { cityMap } from './textures';

// Where everyone sits and stands in the bunker: the long workbenches with a place at each for a
// worker, the board agents' lecterns, the war room's map table for meetings, and the step up to the
// command desk with your chair on it. Everything is where the plan has it (see planMap), as in the castle.
//
// The furniture's after the bunker's in Panzerplatte's fork of the office (github.com/Panzerplatte/agent-office,
// src/client/world/bunker/furniture-parts/, MIT): its workbenches, clamp lamps, lecterns, folding chairs and map table.

const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const SIGN = { bg: '#2f3a2c', color: '#f2e6c4', border: '#c9a227' } as const;

/** A work lamp on a foot in the middle of a workbench, bent over to one side. */
function workLamp(kit: Kit, side: number): THREE.Group {
  const { steelDark, brass, olive, bulb } = kit.mats;
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.03, 12), steelDark, 0, 0.015, 0, false));
  const elbow = vec(-side * 0.08, 0.34, 0);
  const head = vec(side * 0.12, 0.5, 0);
  g.add(rod(vec(0, 0.02, 0), elbow, 0.012, steelDark), rod(elbow, head, 0.012, steelDark));
  g.add(mesh(new THREE.SphereGeometry(0.024, 8, 6), brass, elbow.x, elbow.y, elbow.z, false));
  const shade = new THREE.Group();
  shade.position.copy(head);
  shade.rotation.z = side * 0.35;
  shade.add(mesh(new THREE.CylinderGeometry(0.04, 0.11, 0.13, 12), olive, 0, -0.05, 0, false));
  shade.add(mesh(new THREE.SphereGeometry(0.045, 8, 6), bulb, 0, -0.11, 0, false));
  g.add(shade);
  return g;
}

/** The long workbenches, as the plan has them: worn planks on steel trestles, a plank to sit on down each side, and lamps along the middle. */
export function buildBenches(kit: Kit) {
  const { planks, steel, steelDark, woodDark } = kit.mats;
  for (const t of kit.plan.tables) {
    const g = placed(t.x, 0, t.z, t.rotY);
    const top = TABLE_TOP;
    g.add(mesh(meterBox(t.length, 0.09, t.width, 1.5).rotateY(Math.PI / 2), planks, 0, top - 0.045, 0));
    for (const s of [-1, 1]) g.add(mesh(box(0.025, 0.07, t.length), steelDark, s * (t.width / 2 + 0.005), top - 0.05, 0, false));
    const legs = Math.max(2, Math.round(t.length / 3.4) + 1);
    for (let i = 0; i < legs; i++) {
      const z = -t.length / 2 + 0.5 + (i * (t.length - 1)) / (legs - 1);
      g.add(mesh(box(t.width - 0.2, 0.06, 0.09), steelDark, 0, top - 0.12, z, false));
      g.add(mesh(box(t.width - 0.3, 0.05, 0.08), steelDark, 0, 0.3, z, false));
      for (const s of [-1, 1]) {
        const x = s * (t.width / 2 - 0.24);
        const leg = mesh(box(0.08, top - 0.1, 0.08), steel, x, (top - 0.1) / 2, z);
        leg.rotation.z = s * 0.1;
        g.add(leg);
      }
    }
    // Lamps between the places, turned one way and the other.
    const step = t.length / t.seats;
    for (let i = 1; i < t.seats; i++) {
      const lamp = workLamp(kit, i % 2 ? 1 : -1);
      lamp.position.set(0, top, -t.length / 2 + i * step);
      g.add(lamp);
    }
    for (const s of t.sides) {
      const x = s * (t.width / 2 + BENCH_OUT);
      g.add(mesh(meterBox(t.length - 0.2, 0.07, 0.42, 1.5).rotateY(Math.PI / 2), planks, x, BENCH_TOP - 0.035, 0));
      g.add(mesh(box(0.06, 0.08, t.length - 0.6), woodDark, x, BENCH_TOP - 0.11, 0, false));
      for (let i = 0; i < legs; i++) g.add(mesh(box(0.34, BENCH_TOP - 0.07, 0.07), steelDark, x, (BENCH_TOP - 0.07) / 2, -t.length / 2 + 0.6 + (i * (t.length - 1.2)) / (legs - 1)));
      collide(kit, t.x + Math.cos(t.rotY) * x, t.z - Math.sin(t.rotY) * x, 0.44, t.length - 0.2, t.rotY, BENCH_TOP);
    }
    kit.still.add(g);
    collide(kit, t.x, t.z, t.width, t.length, t.rotY, top);
  }
}

/** Somewhere for a seat's laptop, its worker or its dancer to go, `scale` times their size. */
function anchor(g: THREE.Group, x: number, y: number, z: number, rotY = 0, scale = 1): THREE.Object3D {
  const o = new THREE.Object3D();
  o.position.set(x, y, z);
  o.rotation.y = rotY;
  o.scale.setScalar(scale);
  g.add(o);
  return o;
}

/** A place at a workbench: its laptop, the worker on the plank, a tin mug and a manual beside it, and the '+' while it's free. */
export function placeSetting(kit: Kit, def: DeskDef, overflow: boolean): { view: DeskView; it: Interactable } {
  const g = placed(def.x, 0, def.z, def.rotY);
  const laptopAnchor = anchor(g, 0, TABLE_TOP, -0.02, 0, 1.2);
  const seatAnchor = anchor(g, 0, BENCH_TOP - 0.08, 0.85, Math.PI, 0.82);
  const stage = anchor(g, 0.66, TABLE_TOP - 0.07, 0.12);
  g.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 12), kit.mats.enamel, -0.6, TABLE_TOP + 0.05, 0.12, false));
  const manual = mesh(box(0.2, 0.03, 0.27), kit.mats.oliveDark, -0.62, TABLE_TOP + 0.015, -0.16, false);
  manual.rotation.y = 0.15;
  g.add(manual);
  const vacancy = vacancyMarker(1.35);
  g.add(vacancy);
  // An overflow seat is put away until they're all taken (see setBeanbags).
  g.visible = !overflow;
  const it: Interactable = { kind: 'desk', deskId: def.id, ...xz(deskSeat(def, 1.25)), radius: 1.3, off: overflow };
  kit.interactables.push(it);
  g.userData.interact = it;
  kit.group.add(g);
  return { view: { def, group: g, laptopAnchor, seatAnchor, stage, chair: new THREE.Group(), vacancy, vacancyY: 1.35 }, it };
}

const LECTERN_SIGN: Record<StationKind, string> = { issues: '📻 Ask me', pulls: '🔀 Ask me', queue: '📋 Ask me' };

/** A board agent's lectern: a steel box on a crate base with a band in the agent's color; it stands behind it, as at the office's kiosk. */
export function lectern(kit: Kit, def: DeskDef): DeskView {
  const kind = def.station!;
  const { olive, steelDark, woodDark, enamel } = kit.mats;
  const color = STATION_AGENT[kind].color;
  const g = placed(def.x, 0, def.z, def.rotY);
  const { width, depth, height } = KIOSK;
  g.add(mesh(box(width, 0.1, depth + 0.04), woodDark, 0, 0.05, 0));
  g.add(mesh(box(width - 0.16, height - 0.1, depth - 0.12), olive, 0, height / 2, 0));
  g.add(mesh(box(width - 0.13, 0.07, depth - 0.09), new THREE.MeshBasicMaterial({ color }), 0, height - 0.14, 0, false));
  g.add(mesh(box(width, 0.05, depth), steelDark, 0, height - 0.025, 0));
  const paper = mesh(box(0.24, 0.008, 0.3), enamel, 0.08, height + 0.004, 0, false);
  paper.rotation.y = 0.12;
  g.add(paper);
  const sign = textPlane(LECTERN_SIGN[kind], { ...SIGN, border: color, size: 56 });
  sign.scale.multiplyScalar(0.5);
  sign.position.set(0, height * 0.5, -(depth - 0.12) / 2 - 0.01);
  sign.rotation.y = Math.PI;
  g.add(sign);
  const laptopAnchor = anchor(g, 0, 0, 0);
  laptopAnchor.visible = false;
  // On its feet behind it, facing it and the hall beyond.
  const seatAnchor = anchor(g, 0, -0.07 * 1.1, KIOSK.stand, Math.PI, 1.1);
  const vacancy = new THREE.Group();
  vacancy.add(seatAnchor.clone());
  g.add(vacancy);
  const stage = anchor(g, 0, height, 0, Math.PI);
  kit.group.add(g);
  const corners = [-1, 1].flatMap((t) => [-0.25, KIOSK.stand + 0.35].map((s) => deskPoint(def, (t * KIOSK.width) / 2, s)));
  const [xs, zs] = [corners.map((p) => p[0]), corners.map((p) => p[1])];
  kit.colliders.push({ minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs), top: 1.5, fence: true });
  const [x, z] = deskPoint(def, 0, -1);
  const it: Interactable = { kind: 'station', deskId: def.id, x, z, radius: 1.3 };
  kit.interactables.push(it);
  g.userData.interact = it;
  return { def, group: g, laptopAnchor, seatAnchor, stage, chair: new THREE.Group(), vacancy, vacancyY: 0 };
}

/** The war room: a round table with the map of a city under its rim, folding chairs, and a board on an easel for what the meeting writes. */
export function buildWarRoom(kit: Kit): { board?: THREE.Mesh; sign?: THREE.Mesh } {
  const cp = kit.plan.council;
  if (!cp) return {};
  const { planks, steelDark, plateDark, black, woodDark, brass } = kit.mats;
  const { radius: R, height: H } = COUNCIL;
  const t = placed(cp.x, 0, cp.z);
  t.add(mesh(new THREE.CylinderGeometry(R, R, 0.09, 36), woodDark, 0, H - 0.05, 0));
  t.add(mesh(new THREE.CircleGeometry(R - 0.07, 40).rotateX(-Math.PI / 2).rotateY(cp.rotY), painted(cityMap(), true), 0, H - 0.002, 0, false));
  t.add(mesh(new THREE.TorusGeometry(R - 0.03, 0.035, 6, 44).rotateX(Math.PI / 2), brass, 0, H - 0.025, 0, false));
  t.add(mesh(new THREE.CylinderGeometry(0.29, 0.29, H - 0.1, 18), plateDark, 0, (H - 0.1) / 2, 0));
  t.add(mesh(new THREE.CylinderGeometry(0.6, 0.64, 0.06, 20), steelDark, 0, 0.03, 0));
  kit.group.add(t);
  // A square inside the round top, so its corners don't stick out past the edge.
  const r = R * Math.SQRT1_2;
  kit.colliders.push({ minX: cp.x - r, maxX: cp.x + r, minZ: cp.z - r, maxZ: cp.z + r, top: H });
  const meeting: Interactable = { kind: 'meeting', x: cp.x, z: cp.z, radius: 2.5 };
  t.userData.interact = meeting;
  kit.interactables.push(meeting);
  for (const def of kit.plan.meeting) kit.desks.set(def.id, foldingChair(kit, def));
  // The easel behind the table, away from its head, with the meeting's board and how it's going.
  const stand = placed(cp.x - Math.sin(cp.rotY) * COUNCIL.easel, 0, cp.z - Math.cos(cp.rotY) * COUNCIL.easel, cp.rotY);
  for (const sx of [-1, 1]) {
    stand.add(mesh(box(0.1, 2.4, 0.1), steelDark, sx * 1.05, 1.2, -0.05));
    stand.add(mesh(box(0.14, 0.06, 0.5), steelDark, sx * 1.05, 0.03, -0.02, false));
  }
  stand.add(mesh(meterBox(2.52, 1.62, 0.08, 1.2), plateDark, 0, 1.95, 0.02));
  stand.add(mesh(meterBox(1.3, 0.42, 0.06, 1.2), planks, 0, 0.92, 0.02));
  const plane = (w: number, h: number, y: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    m.position.set(0, y, 0.07);
    stand.add(m);
    return m;
  };
  const board = plane(2.3, 1.4, 1.95);
  const sign = plane(1.2, 0.34, 0.92);
  const title = textPlane('🗺️ War room', { ...SIGN, size: 56 });
  title.scale.multiplyScalar(0.62);
  title.position.set(0, 2.98, 0.06);
  stand.add(title);
  for (const sx of [-1, 1]) stand.add(rod(vec(sx * 0.3, 2.76, 0.03), vec(sx * 0.3, 2.86, 0.05), 0.012, black));
  stand.userData.interact = meeting;
  kit.group.add(stand);
  const [minX, maxX, minZ, maxZ] = boxFootprint(stand.position.x, stand.position.z, 2.6, 0.5, cp.rotY);
  kit.colliders.push({ minX, maxX, minZ, maxZ, top: 99 });
  return { board, sign };
}

/** A steel folding chair at the war room's table, its laptop on the table in front of it. */
function foldingChair(kit: Kit, def: DeskDef): DeskView {
  const g = placed(def.x, 0, def.z, def.rotY);
  const { olive, oliveDark } = kit.mats;
  const chair = placed(0, 0, 0.85);
  chair.add(mesh(box(0.48, 0.04, 0.46), olive, 0, 0.48, 0));
  chair.add(mesh(box(0.46, 0.28, 0.03), olive, 0, 0.9, 0.25));
  for (const sx of [-1, 1]) {
    chair.add(rod(vec(sx * 0.22, 0.47, 0.18), vec(sx * 0.23, 0, -0.22), 0.017, oliveDark, true));
    chair.add(rod(vec(sx * 0.23, 0, 0.27), vec(sx * 0.22, 1.05, 0.25), 0.017, oliveDark, true));
  }
  for (const z of [-0.2, 0.26]) chair.add(mesh(box(0.44, 0.02, 0.02), oliveDark, 0, 0.09, z, false));
  g.add(chair);
  const laptopAnchor = anchor(g, 0, COUNCIL.height, COUNCIL.tome.z, 0, COUNCIL.tome.scale);
  const seatAnchor = anchor(g, 0, 0.44, 0.85, Math.PI, 0.82);
  // A merge's dance party: up on its chair rather than the table, which the five laptops fill.
  const stage = anchor(g, 0, 0.5, 0.85);
  const vacancy = vacancyMarker(1.45);
  g.add(vacancy);
  kit.group.add(g);
  collide(kit, def.x + Math.sin(def.rotY) * 0.85, def.z + Math.cos(def.rotY) * 0.85, 0.6, 0.6, 0, 0.5);
  const it: Interactable = { kind: 'desk', deskId: def.id, ...xz(deskSeat(def, 1.5)), radius: 1.1 };
  kit.interactables.push(it);
  g.userData.interact = it;
  return { def, group: g, laptopAnchor, seatAnchor, stage, chair, vacancy, vacancyY: 1.45 };
}

/** The step up at the command end, striped along its edge, and your chair on it: cracked leather on a steel frame. (The desk itself is a prop.) */
export function buildCommand(kit: Kit) {
  const t = kit.plan.throne;
  const dais = kit.plan.dais;
  if (!t || !dais) return;
  const { concrete, plateDark, hazard, steelDark, steel, leather, brass } = kit.mats;
  const g = placed(t.x, 0, t.z, t.rotY);
  // It runs 2.4 m in front of the chair (the rest behind), with its steps down from there.
  const front = 2.4;
  const stepD = 0.7;
  const top = dais.height;
  const at = (lz: number) => [t.x + Math.sin(t.rotY) * lz, t.z + Math.cos(t.rotY) * lz] as const;
  if (top > 0) {
    const lift = (w: number, y: number, d: number, lz: number) => {
      const slab = placed(0, 0, lz);
      slab.add(mesh(meterBox(w, y, d, 4), concrete, 0, y / 2, 0));
      slab.add(mesh(meterBox(w + 0.02, 0.05, 0.1, 1.2), plateDark, 0, y - 0.02, d / 2 - 0.04, false));
      if (y > 0.16) slab.add(mesh(stripes(w, y - 0.07), hazard, 0, (y - 0.05) / 2, d / 2 + 0.006, false));
      g.add(slab);
      const [x, z] = at(lz);
      collide(kit, x, z, w, d, t.rotY, y);
    };
    lift(dais.width, top, dais.depth, front - dais.depth / 2);
    for (let k = 1; k <= dais.steps; k++) lift(dais.width - k * 0.4, (top * (dais.steps + 1 - k)) / (dais.steps + 1), stepD, front + (k - 0.5) * stepD);
  }
  kit.still.add(g);
  const chair = placed(t.x, top, t.z, t.rotY);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    chair.add(rod(vec(0, 0.14, -0.05), vec(Math.sin(a) * 0.5, 0.05, Math.cos(a) * 0.5 - 0.05), 0.035, steelDark, true));
  }
  chair.add(mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.5, 12), steel, 0, 0.36, -0.05));
  chair.add(mesh(roundedBox(1.02, 0.16, 0.94, 0.1), leather, 0, 0.66, 0.02));
  chair.add(mesh(roundedBox(0.98, 1.2, 0.18, 0.08), leather, 0, 1.3, -0.46));
  chair.add(mesh(box(1.06, 1.28, 0.06), steelDark, 0, 1.3, -0.57));
  for (const x of [-0.28, 0, 0.28]) for (const y of [1.05, 1.35, 1.65]) chair.add(mesh(new THREE.SphereGeometry(0.022, 8, 6), brass, x, y, -0.365, false));
  for (const sx of [-1, 1]) {
    chair.add(mesh(roundedBox(0.16, 0.1, 0.8, 0.04), leather, sx * 0.6, 0.98, -0.02));
    chair.add(mesh(box(0.05, 0.34, 0.06), steelDark, sx * 0.6, 0.78, 0.26, false));
    chair.add(mesh(box(0.05, 0.34, 0.06), steelDark, sx * 0.6, 0.78, -0.3, false));
  }
  kit.group.add(chair);
  collide(kit, t.x - Math.sin(t.rotY) * 0.2, t.z - Math.cos(t.rotY) * 0.2, THRONE_SIZE.width, THRONE_SIZE.depth, t.rotY, 99);
  const seat: Interactable = { kind: 'seat', seatId: t.id, x: t.x, y: t.y, z: t.z, radius: 1.7 };
  chair.userData.interact = seat;
  kit.interactables.push(seat);
}
