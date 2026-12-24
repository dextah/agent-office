import * as THREE from 'three';
import { mesh, toon } from '../toon';
import { canvasTexture } from '../texture';
import { jerrycan } from './clutter';
import { painted } from './kit';
import { STENCIL } from './textures';

// The bunker's workshop: a bench with a vice and a toolbox on it, and a board of tools over it. Its
// wall is behind it at z = 0, and it faces +z.
//
// From the bunker in Panzerplatte's fork of the office (github.com/Panzerplatte/agent-office,
// src/client/world/bunker/, MIT).

const WOOD = '#b98a54';
const WOOD_DARK = '#7a5432';
const STEEL_DARK = '#4a5162';
const OLIVE = '#56643a';

const PEG = { w: 1.9, h: 1.05, y: 1.08 } as const;

interface ToolDef {
  /** Where it hangs on the pegboard, from its bottom-left corner, in meters. */
  x: number;
  y: number;
  kind: 'wrench' | 'hammer' | 'screwdriver' | 'saw' | 'pliers' | 'tape' | 'coil' | 'square';
  rot?: number;
  color?: string;
  /** Not on its hook: just the painted outline where it goes. */
  missing?: boolean;
}

const TOOLS: ToolDef[] = [
  { x: 0.2, y: 0.6, kind: 'saw' },
  { x: 0.55, y: 0.72, kind: 'hammer' },
  { x: 0.75, y: 0.72, kind: 'hammer', missing: true },
  { x: 0.95, y: 0.8, kind: 'screwdriver', color: '#e63946' },
  { x: 1.04, y: 0.8, kind: 'screwdriver', color: '#ffd166' },
  { x: 1.13, y: 0.8, kind: 'screwdriver', color: '#06d6a0', missing: true },
  { x: 1.22, y: 0.8, kind: 'screwdriver', color: '#118ab2' },
  { x: 1.45, y: 0.78, kind: 'wrench' },
  { x: 1.57, y: 0.74, kind: 'wrench', rot: 0.0 },
  { x: 1.7, y: 0.7, kind: 'wrench', missing: true },
  { x: 0.5, y: 0.28, kind: 'pliers' },
  { x: 0.78, y: 0.3, kind: 'tape' },
  { x: 1.08, y: 0.3, kind: 'coil' },
  { x: 1.5, y: 0.3, kind: 'square' },
];

/** A tool's silhouette, for its outline on the shadow board. Sizes in pixels at 200 px a meter. */
function toolOutline(g: CanvasRenderingContext2D, t: ToolDef, px: number, py: number) {
  g.save();
  g.translate(px, py);
  g.rotate(-(t.rot ?? 0));
  g.beginPath();
  switch (t.kind) {
    case 'hammer':
      g.rect(-4, -10, 8, 50);
      g.rect(-16, -18, 32, 12);
      break;
    case 'screwdriver':
      g.rect(-2, -10, 4, 30);
      g.rect(-5, 20, 10, 22);
      break;
    case 'wrench':
      g.rect(-4, -40, 8, 70);
      g.arc(0, -42, 9, 0, Math.PI * 2);
      g.arc(0, 32, 8, 0, Math.PI * 2);
      break;
    default:
      break;
  }
  g.fill();
  g.restore();
}

function pegboardTexture(): THREE.CanvasTexture {
  const S = 200;
  return canvasTexture(Math.round(PEG.w * S), Math.round(PEG.h * S), (g) => {
    const W = PEG.w * S;
    const H = PEG.h * S;
    g.fillStyle = '#c8a36f';
    g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(70,45,20,0.6)';
    for (let y = 8; y < H; y += 16) for (let x = 8; x < W; x += 16) g.fillRect(x - 1.5, y - 1.5, 3, 3);
    // Painted outlines where each tool hangs, so you can see what's missing.
    g.fillStyle = 'rgba(40,40,46,0.75)';
    for (const t of TOOLS) toolOutline(g, t, t.x * S, H - t.y * S);
    // A strip of tape along the top with a label.
    g.fillStyle = '#f1e3b5';
    g.fillRect(W / 2 - 110, 6, 220, 26);
    g.fillStyle = '#2b2d42';
    g.font = `bold 20px ${STENCIL}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('PUT IT BACK!', W / 2, 20);
    g.strokeStyle = WOOD_DARK;
    g.lineWidth = 10;
    g.strokeRect(0, 0, W, H);
  });
}

/** One tool on the board, built facing +z with its hook point at the origin. */
function tool(t: ToolDef): THREE.Object3D {
  const g = new THREE.Group();
  const steel = toon('#c9d1d9');
  const grip = toon(t.color ?? '#d62828');
  const wood = toon(WOOD);
  switch (t.kind) {
    case 'hammer':
      g.add(mesh(new THREE.BoxGeometry(0.04, 0.26, 0.03), wood, 0, -0.07, 0.02));
      g.add(mesh(new THREE.BoxGeometry(0.16, 0.055, 0.045), toon(STEEL_DARK), 0, 0.06, 0.025));
      break;
    case 'screwdriver':
      g.add(mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.15, 6), steel, 0, 0.0, 0.02));
      g.add(mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.11, 8), grip, 0, -0.13, 0.02));
      break;
    case 'wrench':
      g.add(mesh(new THREE.BoxGeometry(0.035, 0.33, 0.012), steel, 0, -0.03, 0.015));
      g.add(mesh(new THREE.TorusGeometry(0.035, 0.013, 5, 10, Math.PI * 1.5), steel, 0, 0.17, 0.015).rotateZ(-Math.PI * 0.25));
      g.add(mesh(new THREE.TorusGeometry(0.03, 0.012, 5, 12), steel, 0, -0.2, 0.015));
      break;
    case 'saw': {
      const shape = new THREE.Shape();
      shape.moveTo(0, 0);
      shape.lineTo(0.5, 0.02);
      shape.lineTo(0.5, 0.1);
      shape.lineTo(0, 0.16);
      shape.closePath();
      const blade = mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.006, bevelEnabled: false }), steel, 0, -0.08, 0.012);
      g.add(blade);
      g.add(mesh(new THREE.BoxGeometry(0.12, 0.15, 0.03), wood, -0.04, 0, 0.02));
      g.rotation.z = Math.PI / 2;
      break;
    }
    case 'pliers':
      for (const s of [-1, 1]) {
        const arm = mesh(new THREE.BoxGeometry(0.025, 0.2, 0.015), grip, s * 0.025, -0.05, 0.015);
        arm.rotation.z = s * 0.18;
        g.add(arm);
        g.add(mesh(new THREE.BoxGeometry(0.02, 0.07, 0.016), steel, s * 0.008, 0.08, 0.016));
      }
      break;
    case 'tape': {
      const c = mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 14), toon('#ffd166'), 0, 0, 0.03);
      c.rotation.x = Math.PI / 2;
      g.add(c);
      g.add(mesh(new THREE.BoxGeometry(0.03, 0.03, 0.045), toon('#2b2d42'), 0.04, -0.04, 0.03));
      break;
    }
    case 'coil': {
      const c = mesh(new THREE.TorusGeometry(0.11, 0.022, 6, 18), toon('#e76f51'), 0, -0.06, 0.03);
      g.add(c);
      g.add(mesh(new THREE.TorusGeometry(0.095, 0.02, 6, 18), toon('#e76f51'), 0.01, -0.07, 0.05));
      break;
    }
    case 'square':
      g.add(mesh(new THREE.BoxGeometry(0.03, 0.3, 0.01), steel, 0, -0.05, 0.015));
      g.add(mesh(new THREE.BoxGeometry(0.2, 0.04, 0.012), wood, 0.085, -0.18, 0.015));
      break;
  }
  // The hook it hangs from.
  g.add(mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.05, 4), toon(STEEL_DARK), 0, 0.02, 0.02, false).rotateX(Math.PI / 2));
  g.rotation.z += t.rot ?? 0;
  return g;
}

/**
 * The workshop corner: a worn workbench `PEG.w` wide against the wall, a pegboard of tools over it
 * (with outlines painted where the missing ones go), a vice on one end, a toolbox on the other,
 * jerrycans and a crate of parts under it.
 */
export function workshop(): THREE.Group {
  const g = new THREE.Group();
  const W = PEG.w;
  const D = 0.62;
  const TOP = 0.9;
  const wood = toon(WOOD);
  const woodDark = toon(WOOD_DARK);
  g.add(mesh(new THREE.BoxGeometry(W, 0.07, D), wood, 0, TOP - 0.035, D / 2 + 0.02));
  // Scorch marks and a ring stain, as blobs on the top.
  g.add(mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.004, 14), woodDark, -0.35, TOP + 0.002, 0.42, false));
  for (const x of [-W / 2 + 0.06, W / 2 - 0.06])
    for (const z of [0.08, D - 0.04]) g.add(mesh(new THREE.BoxGeometry(0.07, TOP - 0.07, 0.07), woodDark, x, (TOP - 0.07) / 2, z));
  g.add(mesh(new THREE.BoxGeometry(W - 0.1, 0.04, D - 0.1), woodDark, 0, 0.22, D / 2 + 0.02));
  g.add(mesh(new THREE.BoxGeometry(W - 0.1, 0.12, 0.03), woodDark, 0, TOP - 0.13, D + 0.0));

  // The pegboard and its tools.
  const board = mesh(new THREE.PlaneGeometry(W, PEG.h), painted(pegboardTexture()), 0, PEG.y + PEG.h / 2, 0.015, false);
  g.add(board);
  for (const t of TOOLS) {
    if (t.missing) continue;
    const o = tool(t);
    o.position.set(-W / 2 + t.x, PEG.y + t.y, 0.015);
    g.add(o);
  }

  // The vice, bolted to the right-hand end, its jaws over the front edge.
  const blue = toon('#3a6ea5');
  const vx = W / 2 - 0.22;
  const vz = D - 0.02;
  g.add(mesh(new THREE.BoxGeometry(0.2, 0.06, 0.22), blue, vx, TOP + 0.03, vz - 0.12));
  g.add(mesh(new THREE.BoxGeometry(0.22, 0.13, 0.07), blue, vx, TOP + 0.12, vz - 0.12));
  g.add(mesh(new THREE.BoxGeometry(0.22, 0.13, 0.07), blue, vx, TOP + 0.12, vz + 0.02));
  g.add(mesh(new THREE.BoxGeometry(0.2, 0.02, 0.03), toon(STEEL_DARK), vx, TOP + 0.19, vz - 0.075, false));
  g.add(mesh(new THREE.BoxGeometry(0.2, 0.02, 0.03), toon(STEEL_DARK), vx, TOP + 0.19, vz - 0.025, false));
  g.add(mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.26, 8), toon('#c9d1d9'), vx, TOP + 0.1, vz + 0.12, false).rotateX(Math.PI / 2));
  g.add(mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.26, 6), toon('#c9d1d9'), vx, TOP + 0.1, vz + 0.25, false).rotateZ(Math.PI / 2));
  for (const s of [-1, 1]) g.add(mesh(new THREE.SphereGeometry(0.018, 6, 4), toon('#c9d1d9'), vx + s * 0.13, TOP + 0.1, vz + 0.25, false));
  // A bit of wood caught in its jaws.
  g.add(mesh(new THREE.BoxGeometry(0.05, 0.2, 0.1), wood, vx, TOP + 0.22, vz - 0.05));

  // The toolbox on the left-hand end, lid shut, handle up.
  const red = toon('#c0392b');
  const tx = -W / 2 + 0.35;
  g.add(mesh(new THREE.BoxGeometry(0.5, 0.2, 0.24), red, tx, TOP + 0.1, 0.3));
  g.add(mesh(new THREE.BoxGeometry(0.52, 0.03, 0.26), toon('#9b2c22'), tx, TOP + 0.13, 0.3, false));
  g.add(mesh(new THREE.BoxGeometry(0.06, 0.04, 0.02), toon('#c9d1d9'), tx, TOP + 0.1, 0.43, false));
  g.add(mesh(new THREE.TorusGeometry(0.08, 0.012, 5, 12, Math.PI), toon('#2b2d42'), tx, TOP + 0.21, 0.3, false));
  // A rag and an oil can beside it.
  const rag = mesh(new THREE.SphereGeometry(0.08, 7, 5), toon('#dfe7ef'), tx + 0.42, TOP + 0.03, 0.42, false);
  rag.scale.set(1, 0.35, 0.8);
  g.add(rag);
  const can = new THREE.Group();
  can.add(mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.12, 12), toon('#e9c46a'), 0, 0.06, 0));
  const nozzle = mesh(new THREE.CylinderGeometry(0.006, 0.014, 0.18, 6), toon('#e9c46a'), 0.04, 0.17, 0, false);
  nozzle.rotation.z = -0.6;
  can.add(nozzle);
  can.position.set(0.1, TOP, 0.25);
  g.add(can);

  // Under the bench: two jerrycans and a crate of spare parts.
  const j1 = jerrycan(OLIVE);
  j1.position.set(-0.55, 0, 0.18);
  const j2 = jerrycan('#c0392b');
  j2.position.set(-0.15, 0, 0.2);
  j2.rotation.y = 0.15;
  g.add(j1, j2);
  return g;
}
