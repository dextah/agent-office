import * as THREE from 'three';
import type { FloorPalette } from '../../../shared/floors';
import type { MapPlan } from '../../../shared/maps';
import type { BunkerPropKind } from '../../../shared/maps/bunker-props';
import { NavGrid, type Pt } from '../../../shared/nav';
import { buildEscort, buildHerald } from './people';
import type { Interactable } from '../types';
import { textPlane } from '../toon';
import type { World } from '../world';
import { buildBoards } from './boards';
import { buildLift } from './elevator';
import { bake, materials, type Kit } from './kit';
import { PROPS } from './props';
import { buildBenches, buildCommand, buildWarRoom, lectern, placeSetting } from './seats';
import { buildShell } from './shell';

/*
 * The bunker's style of map (see shared/maps/bunker.ts for the bunker itself): a low concrete vault
 * on steel ribs deep underground, pipes, cables and a duct along it, caged lamps, and a blast door
 * for the one way in. Everything is placed from the map's plan, so another map in this style is just
 * other numbers.
 *
 * How it looks comes from Panzerplatte's fork of the office (github.com/Panzerplatte/agent-office,
 * src/client/world/bunker/, MIT), where the bunker is a coat over the office's own floor: its
 * concrete, shutters, blast door, lamps, furniture and clutter are here as parts a map can place.
 *
 * It goes up a part at a time, each in a file of its own beside this one: the shell, what's overhead,
 * the props (clutter.ts, workshop.ts and signs.ts have the bigger ones), the seats, the boards and
 * the people. What they build with is in kit.ts, and the pictures on it all in textures.ts.
 */

/** Puts up the bunker in `plan` (a bunker-style map). */
export function buildBunker(plan: MapPlan): World {
  const c = plan.config!;
  const b = plan.bounds;
  const H = plan.height;
  const pal = { concrete: '#a9acab', floor: '#94979a', steel: '#6b737d', wood: '#9a6b43', hazard: '#f2b51d', ...(c.palette ?? {}) };
  const group = new THREE.Group();
  const kit: Kit = {
    plan,
    pal,
    group,
    still: new THREE.Group(),
    colliders: [],
    interactables: [],
    mats: materials(pal),
    height: H,
    desks: new Map(),
    lights: [],
    moving: [],
    floorAt(x, z) {
      let top = 0;
      for (const cc of kit.colliders) if (cc.top < 50 && !cc.fence && cc.top > top && x > cc.minX && x < cc.maxX && z > cc.minZ && z < cc.maxZ) top = cc.top;
      return top;
    },
  };

  const shell = buildShell(kit);
  // The step up to the desk before the props, so what stands on it stands on its top (see Kit.floorAt).
  buildCommand(kit);
  for (const p of c.props ?? []) PROPS[p.kind as BunkerPropKind](kit, p);
  buildBenches(kit);
  const overflow = new Map<string, Interactable>();
  for (const def of plan.desks) kit.desks.set(def.id, placeSetting(kit, def, false).view);
  for (const def of plan.overflow) {
    const { view, it } = placeSetting(kit, def, true);
    kit.desks.set(def.id, view);
    overflow.set(def.id, it);
  }
  for (const def of plan.stations) kit.desks.set(def.id, lectern(kit, def));
  const warRoom = buildWarRoom(kit);
  const boardMeshes = buildBoards(kit);
  const herald = buildHerald(kit);
  const escort = buildEscort(kit);
  const elevator = buildLift(kit);
  group.add(bake(kit.still));

  // Whose bunker it is, on a plate over the plan behind the desk.
  const nameAt = plan.throne ?? { x: (b.minX + b.maxX) / 2, z: b.minZ + 0.3, rotY: 0 };
  let nameplate: ReturnType<typeof textPlane> | null = null;
  let name = '';
  const christen = () => {
    if (nameplate) {
      nameplate.removeFromParent();
      nameplate.geometry.dispose();
      nameplate.material.map?.dispose();
      nameplate.material.dispose();
      nameplate = null;
    }
    if (!name) return;
    nameplate = textPlane(`⚠️ ${name.toUpperCase()} COMMAND`, { bg: '#2f3a2c', color: '#f2e6c4', border: `#${kit.mats.accent.color.getHexString()}`, size: 64 });
    // On the wall behind the chair, facing down the hall, no wider than the step it's over.
    const wide = (nameplate.geometry as THREE.PlaneGeometry).parameters.width;
    nameplate.scale.multiplyScalar(Math.min(1.2, 9 / wide));
    const [bx, bz] = [-Math.sin(nameAt.rotY), -Math.cos(nameAt.rotY)];
    const reach = (at: number, d: number, lo: number, hi: number) => (Math.abs(d) < 1e-6 ? Infinity : ((d > 0 ? hi : lo) - at) / d);
    const back = Math.min(reach(nameAt.x, bx, b.minX, b.maxX), reach(nameAt.z, bz, b.minZ, b.maxZ)) - 0.07;
    nameplate.position.set(nameAt.x + bx * back, H - 1.02, nameAt.z + bz * back);
    nameplate.rotation.y = nameAt.rotY;
    group.add(nameplate);
  };

  // Walking about: in past the blast door and out again, round what's in the way.
  const nav = new NavGrid(b, plan.obstacles!);
  const { doorAt, out } = shell;
  const inside: Pt = [plan.door.x, plan.door.z];
  const threshold: Pt = [doorAt.x + out[0] * 0.25, doorAt.z + out[1] * 0.25];
  const beyond: Pt = [doorAt.x + out[0] * 4.6, doorAt.z + out[1] * 4.6];
  let doorOpen = 0;

  // How it's lit: by its lamps, the same at any hour. The scene's sun is a soft light from overhead.
  const lampSky = new THREE.Color('#f6f1e8');
  const lampGround = new THREE.Color('#6b6a68');
  const overhead = new THREE.Color('#fff3e2');
  const dust = new THREE.Color('#2a2622');
  const down = new THREE.Vector3(5, 45, 7);
  const hsl = { h: 0, s: 0, l: 0 };
  const accent = new THREE.Color();
  const gongAt = kit.gong?.top;

  return {
    plan,
    group,
    colliders: kit.colliders,
    interactables: kit.interactables,
    pickables: [group],
    desks: kit.desks,
    boardMeshes,
    meetingBoard: warRoom.board,
    meetingSign: warRoom.sign,
    gong: kit.gong,
    nav,
    ways: {
      home: (seat, from) => ({ way: [...(from ? nav.route(from, inside) : nav.wayFrom(seat, inside)), threshold, beyond], chute: false }),
      in: (seat) => [beyond, threshold, ...nav.wayTo(inside, seat)],
    },
    rain: [{ area: b, top: () => H - 0.9 }],
    device: 'laptop',
    room: { wall: 0.5, enclosed: true },
    escort,
    // Too deep down to hear the rain, or the birds.
    acoustics: { gong: gongAt ? { x: gongAt.x, y: gongAt.y - 1.8, z: gongAt.z } : null, windows: [], vacuum: true },
    herald,
    elevator,
    setBeanbags(outNow) {
      for (const [id, it] of overflow) {
        const show = outNow.has(id);
        kit.desks.get(id)!.group.visible = show;
        it.off = !show;
      }
      return [];
    },
    setLook(p: FloorPalette) {
      // The band painted round the walls takes the floor's own color, so each project's bunker is its own.
      new THREE.Color(p.trim).getHSL(hsl);
      kit.mats.accent.color.copy(accent.setHSL(hsl.h, Math.min(0.75, hsl.s + 0.2), 0.48));
      christen();
    },
    setProjectName(n) {
      elevator?.setFloorName(n);
      if (n === name) return;
      name = n;
      christen();
    },
    update(t, dt, people) {
      for (const move of kit.moving) move(t, dt);
      // The blast door goes up for anyone coming up to it, from either side: slowly, it's heavy.
      let near = false;
      for (const q of people) if (Math.hypot(q.x - doorAt.x, q.z - doorAt.z) < 4.5) near = true;
      const want = near ? 1 : 0;
      if (doorOpen !== want) {
        doorOpen = want > doorOpen ? Math.min(1, doorOpen + dt * 1.1) : Math.max(0, doorOpen - dt * 0.7);
        shell.lift(doorOpen);
      }
      for (const d of kit.desks.values()) {
        if (!d.vacancy.visible || !d.group.visible || d.def.station) continue;
        d.vacancy.position.y = d.vacancyY + Math.sin(t * 2 + d.def.x) * 0.06;
        d.vacancy.rotation.y = t * 1.2;
      }
      kit.gong?.update(dt);
      elevator?.update(dt);
      herald?.person.update(dt, t, false, false);
    },
    mood(lights) {
      lights.hemi.color.copy(lampSky);
      lights.hemi.groundColor.copy(lampGround);
      lights.hemi.intensity = 0.8;
      lights.ambient.color.copy(lampSky);
      lights.ambient.intensity = 0.36;
      lights.sun.color.copy(overhead);
      lights.sun.intensity = 0.55;
      lights.sun.position.copy(lights.sun.target.position).add(down);
      (lights.scene.background as THREE.Color).copy(dust);
      const fog = lights.scene.fog as THREE.Fog | null;
      if (fog) {
        fog.color.copy(dust);
        fog.near = 34;
        fog.far = 120;
      }
    },
    dispose() {
      // Its geometry, and every material with a picture of its own (concrete, signs, maps); the
      // cached toon materials are everyone's, and stay. A sprite's geometry is every sprite's.
      const freed = new Set<THREE.Material>();
      group.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!(o as THREE.Sprite).isSprite) m.geometry?.dispose();
        for (const mat of Array.isArray(m.material) ? m.material : m.material ? [m.material] : []) {
          const map = (mat as THREE.MeshBasicMaterial).map;
          if (!map || freed.has(mat)) continue;
          map.dispose();
          mat.dispose();
          freed.add(mat);
        }
      });
    },
  };
}
