import * as THREE from 'three';
import { mesh, toon } from '../toon';
import { canvasTexture } from '../texture';
import { painted } from './kit';
import { STENCIL, glow, seeded } from './textures';

// What hangs on the bunker's walls to be read, and the field radio: the plan of operations, the
// neon sign, warning signs. Each is built with its wall behind it at z = 0, facing +z.
//
// From the bunker in Panzerplatte's fork of the office (github.com/Panzerplatte/agent-office,
// src/client/world/bunker/, MIT).

const WOOD_DARK = '#7a5432';
const STEEL = '#8d99ae';
const STEEL_DARK = '#4a5162';

/** Something that moves: `t` seconds in, `dt` since the last frame. */
export interface Animated {
  group: THREE.Group;
  update(t: number, dt: number): void;
}

/** A big old map on the wall: coastlines, a grid, contour rings, routes in red and pins. `w` × `h`. */
export function wallMap(w: number, h: number): THREE.Group {
  const g = new THREE.Group();
  const S = 160;
  const tex = canvasTexture(Math.round(w * S), Math.round(h * S), (c) => {
    const W = w * S;
    const H = h * S;
    const rand = seeded(23);
    c.fillStyle = '#9cc3c9';
    c.fillRect(0, 0, W, H);
    // Land: a couple of big wobbly blobs and an island.
    const blob = (cx: number, cy: number, r: number, k: number) => {
      c.beginPath();
      for (let i = 0; i <= 40; i++) {
        const a = (i / 40) * Math.PI * 2;
        const rr = r * (1 + 0.18 * Math.sin(a * k + cx) + 0.1 * Math.sin(a * (k + 3) + cy));
        c.lineTo(cx + Math.cos(a) * rr * 1.3, cy + Math.sin(a) * rr);
      }
      c.closePath();
    };
    c.fillStyle = '#e8d9a8';
    c.strokeStyle = '#6d5a3a';
    c.lineWidth = 3;
    for (const [x, y, r, k] of [
      [W * 0.3, H * 0.45, H * 0.38, 5],
      [W * 0.78, H * 0.35, H * 0.26, 4],
      [W * 0.72, H * 0.82, H * 0.1, 3],
    ]) {
      blob(x, y, r, k);
      c.fill();
      c.stroke();
    }
    // Contours: smaller rings inside the land, greener toward the top.
    for (const [x, y, r] of [
      [W * 0.27, H * 0.42, H * 0.2],
      [W * 0.8, H * 0.33, H * 0.13],
    ]) {
      for (let i = 1; i <= 3; i++) {
        blob(x, y, r * (1 - i * 0.25), 4 + i);
        c.fillStyle = ['#cdd59a', '#b5c77f', '#9db86a'][i - 1];
        c.fill();
        c.lineWidth = 1.5;
        c.stroke();
      }
    }
    // The grid, with letters and numbers along the edges.
    c.strokeStyle = 'rgba(60,50,40,0.35)';
    c.lineWidth = 1.5;
    c.fillStyle = '#3d3326';
    c.font = `bold 18px ${STENCIL}`;
    const cols = 8;
    const rows = 5;
    for (let i = 1; i < cols; i++) {
      c.beginPath();
      c.moveTo((i * W) / cols, 0);
      c.lineTo((i * W) / cols, H);
      c.stroke();
    }
    for (let i = 1; i < rows; i++) {
      c.beginPath();
      c.moveTo(0, (i * H) / rows);
      c.lineTo(W, (i * H) / rows);
      c.stroke();
    }
    c.textAlign = 'center';
    for (let i = 0; i < cols; i++) c.fillText('ABCDEFGH'[i], ((i + 0.5) * W) / cols, 18);
    for (let i = 0; i < rows; i++) c.fillText(String(i + 1), 12, ((i + 0.5) * H) / rows + 6);
    // Routes, dashed in red, between the places that matter.
    const spots = [
      [W * 0.2, H * 0.55, 'HQ'],
      [W * 0.42, H * 0.3, 'DEPOT'],
      [W * 0.8, H * 0.36, 'SECTOR 7'],
      [W * 0.7, H * 0.8, 'DROP'],
    ] as const;
    c.strokeStyle = '#c1121f';
    c.lineWidth = 4;
    c.setLineDash([10, 7]);
    c.beginPath();
    c.moveTo(spots[0][0], spots[0][1]);
    for (const [x, y] of spots.slice(1)) c.quadraticCurveTo((x + spots[0][0]) / 2 + 30, Math.min(y, spots[0][1]) - 40, x, y);
    c.stroke();
    c.setLineDash([]);
    // Each place: a red circle and its name; an X on the drop.
    c.font = `bold 22px ${STENCIL}`;
    for (const [x, y, name] of spots) {
      c.strokeStyle = '#c1121f';
      c.lineWidth = 4;
      c.beginPath();
      c.arc(x, y, 14, 0, Math.PI * 2);
      c.stroke();
      c.fillStyle = '#1d1a14';
      c.fillText(name, x, y - 22);
    }
    // A compass rose in the corner, and the title.
    c.save();
    c.translate(W - 48, H - 48);
    c.fillStyle = '#3d3326';
    for (let i = 0; i < 4; i++) {
      c.rotate(Math.PI / 2);
      c.beginPath();
      c.moveTo(0, -34);
      c.lineTo(7, 0);
      c.lineTo(-7, 0);
      c.closePath();
      c.fill();
    }
    c.restore();
    c.fillText('N', W - 48, H - 88);
    c.fillStyle = 'rgba(255,248,225,0.85)';
    c.fillRect(W * 0.04, H - 52, 250, 38);
    c.fillStyle = '#1d1a14';
    c.textAlign = 'left';
    c.fillText('OPERATION: SHIP IT', W * 0.04 + 12, H - 25);
    // Age: stains and a faded edge.
    for (let i = 0; i < 18; i++) {
      c.fillStyle = `rgba(120,90,40,${0.04 + rand() * 0.06})`;
      c.beginPath();
      c.arc(rand() * W, rand() * H, 10 + rand() * 50, 0, Math.PI * 2);
      c.fill();
    }
    const vignette = c.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.65);
    vignette.addColorStop(0, 'rgba(90,60,20,0)');
    vignette.addColorStop(1, 'rgba(90,60,20,0.35)');
    c.fillStyle = vignette;
    c.fillRect(0, 0, W, H);
  });
  g.add(mesh(new THREE.PlaneGeometry(w, h), painted(tex), 0, 0, 0.04, false));
  // A wooden frame round it.
  const frame = toon(WOOD_DARK);
  const F = 0.07;
  g.add(mesh(new THREE.BoxGeometry(w + 2 * F, F, 0.05), frame, 0, h / 2 + F / 2, 0.03));
  g.add(mesh(new THREE.BoxGeometry(w + 2 * F, F, 0.05), frame, 0, -h / 2 - F / 2, 0.03));
  g.add(mesh(new THREE.BoxGeometry(F, h, 0.05), frame, -w / 2 - F / 2, 0, 0.03));
  g.add(mesh(new THREE.BoxGeometry(F, h, 0.05), frame, w / 2 + F / 2, 0, 0.03));
  // Pins stuck in it.
  const pinGeo = new THREE.SphereGeometry(0.025, 8, 6);
  for (const [u, v, c] of [
    [0.2, 0.45, '#e63946'],
    [0.42, 0.7, '#ffd166'],
    [0.8, 0.64, '#e63946'],
    [0.7, 0.2, '#06d6a0'],
    [0.55, 0.5, '#ffd166'],
  ] as const)
    g.add(mesh(pinGeo.clone(), toon(c), (u - 0.5) * w, (v - 0.5) * h, 0.07, false));
  pinGeo.dispose();
  return g;
}

/** An old field radio: olive case, two big dials, a glowing meter, a speaker grille and a whip aerial. */
export function radio(): Animated {
  const g = new THREE.Group();
  const W = 0.62;
  const H = 0.36;
  const D = 0.3;
  const olive = toon('#5b6b3c');
  g.add(mesh(new THREE.BoxGeometry(W, H, D), olive, 0, H / 2, 0));
  // Corner guards and a carrying handle.
  for (const sx of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.04, H + 0.02, D + 0.02), toon('#3f4a29'), sx * (W / 2 - 0.02), H / 2, 0, false));
  g.add(mesh(new THREE.TorusGeometry(0.1, 0.015, 5, 12, Math.PI), toon('#2b2d42'), 0, H, 0, false));
  // The face: grille, meter, dials, a tuning scale, all drawn.
  const face = canvasTexture(256, 148, (c) => {
    c.fillStyle = '#2f3524';
    c.fillRect(0, 0, 256, 148);
    c.fillStyle = '#1a1d14';
    for (let i = 0; i < 9; i++) c.fillRect(14, 16 + i * 13, 82, 6);
    c.fillStyle = '#f2e8c9';
    c.fillRect(110, 14, 132, 30);
    c.fillStyle = '#2b2d42';
    for (let i = 0; i <= 12; i++) c.fillRect(116 + i * 10, 14, 2, i % 3 ? 8 : 14);
    c.font = `bold 11px ${STENCIL}`;
    c.fillText('88   92   96  100  104  108', 114, 40);
    c.fillStyle = '#e63946';
    c.fillRect(170, 14, 3, 30);
    c.fillStyle = '#d9d2b6';
    c.font = `bold 13px ${STENCIL}`;
    c.textAlign = 'center';
    c.fillText('VOL', 140, 138);
    c.fillText('TUNE', 212, 138);
  });
  g.add(mesh(new THREE.PlaneGeometry(W - 0.08, H - 0.06), painted(face), 0, H / 2, D / 2 + 0.002, false));
  // The meter: a little lit window with a needle that wobbles while it plays.
  const meterMat = new THREE.MeshBasicMaterial({ color: '#ffe8a3' });
  g.add(mesh(new THREE.CircleGeometry(0.045, 16, 0, Math.PI), meterMat, 0.17, H / 2 - 0.02, D / 2 + 0.004, false));
  const needle = mesh(new THREE.BoxGeometry(0.004, 0.04, 0.002), toon('#c1121f'), 0, 0.02, 0, false);
  const needlePivot = new THREE.Group();
  needlePivot.position.set(0.17, H / 2 - 0.02, D / 2 + 0.006);
  needlePivot.add(needle);
  g.add(needlePivot);
  // Knobs.
  for (const [x, r] of [
    [0.06, 0.035],
    [0.17, 0.04],
  ]) {
    const k = mesh(new THREE.CylinderGeometry(r, r, 0.03, 14), toon('#1b1d16'), x, 0.07, D / 2 + 0.015, false);
    k.rotation.x = Math.PI / 2;
    g.add(k);
  }
  // A headset hung on a hook on its side, and the whip aerial leaning back.
  const aerial = mesh(new THREE.CylinderGeometry(0.005, 0.009, 1.0, 5), toon(STEEL), -0.24, H + 0.5, -0.08, false);
  aerial.rotation.z = 0.25;
  aerial.rotation.x = -0.15;
  g.add(aerial);
  g.add(mesh(new THREE.SphereGeometry(0.014, 6, 4), toon('#e63946'), -0.24 - Math.sin(0.25) * 0.5, H + 0.98, -0.08 - 0.075, false));
  g.add(mesh(new THREE.TorusGeometry(0.075, 0.01, 5, 12, Math.PI), toon('#2b2d42'), W / 2 + 0.03, H * 0.62, 0, false).rotateY(Math.PI / 2));
  for (const z of [-0.075, 0.075]) {
    const cup = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 10), toon('#2b2d42'), W / 2 + 0.03, H * 0.62, z, false);
    cup.rotation.z = Math.PI / 2;
    g.add(cup);
  }
  return {
    group: g,
    update: (t) => {
      needlePivot.rotation.z = 0.5 * Math.sin(t * 1.3) + 0.25 * Math.sin(t * 4.1) + 0.12 * Math.sin(t * 9.7);
    },
  };
}

/**
 * The neon "BUNKER" sign: glass tubes of light on a dark steel backing plate, bolted to the wall,
 * buzzing now and then: every so often it stutters, and its middle letter goes out for a moment.
 */
export function neonSign(says = 'BUNKER'): Animated {
  const g = new THREE.Group();
  const W = 3.4;
  const H = 1;
  const px = 160;
  const text = says.toUpperCase().slice(0, 9);
  const draw = (off: number) => (c: CanvasRenderingContext2D) => {
    c.font = `bold ${0.62 * H * px}px "Arial Rounded MT Bold", ${STENCIL}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    const letters = [...text];
    const widths = letters.map((l) => c.measureText(l).width + 14);
    let x = (W * px - widths.reduce((a, b) => a + b, 0)) / 2;
    letters.forEach((l, i) => {
      const cx = x + widths[i] / 2;
      x += widths[i];
      const lit = i !== off;
      // The tube: a wide soft glow, the colored glass, then the hot white core.
      c.shadowColor = lit ? '#ff3d6e' : 'transparent';
      c.shadowBlur = lit ? 30 : 0;
      c.strokeStyle = lit ? '#ff4f7b' : '#5a2a38';
      c.lineWidth = 11;
      c.strokeText(l, cx, (H * px) / 2 + 4);
      c.shadowBlur = lit ? 12 : 0;
      c.strokeStyle = lit ? '#ffd6e2' : '#6b3a48';
      c.lineWidth = 4;
      c.strokeText(l, cx, (H * px) / 2 + 4);
    });
    c.shadowBlur = 0;
  };
  const on = canvasTexture(W * px, H * px, draw(-1));
  const out = canvasTexture(W * px, H * px, draw(Math.floor(text.length / 2)));
  // The backing plate, bolted up, with the transformer box on it.
  g.add(mesh(new THREE.BoxGeometry(W + 0.2, H + 0.2, 0.06), toon('#2a2d36'), 0, 0, 0.03));
  for (const x of [-1, 1]) for (const y of [-1, 1]) g.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 8), toon(STEEL), x * (W / 2 + 0.03), y * (H / 2 + 0.03), 0.07, false).rotateX(Math.PI / 2));
  g.add(mesh(new THREE.BoxGeometry(0.22, 0.14, 0.1), toon('#3a3f4b'), W / 2 - 0.15, -H / 2 - 0.12, 0.05));
  const [lit, stuttering] = [on, out].map((map) => {
    const tubes = mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }), 0, 0, 0.065, false);
    tubes.renderOrder = 3;
    g.add(tubes);
    return tubes;
  });
  stuttering.visible = false;
  // A pink wash on the wall round it.
  const washMat = new THREE.MeshBasicMaterial({ map: glow(), color: '#ff3d6e', transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending });
  const wash = mesh(new THREE.PlaneGeometry(W * 1.9, H * 3), washMat, 0, 0, 0.01, false);
  g.add(wash);

  let next = 4;
  let stutter = 0;
  return {
    group: g,
    update: (t, dt) => {
      if (t > next) {
        stutter = 0.6 + Math.random() * 0.6;
        next = t + 6 + Math.random() * 8;
      }
      stutter = Math.max(0, stutter - dt);
      const blink = stutter > 0 && Math.sin(t * 40) > 0.2;
      lit.visible = !blink;
      stuttering.visible = blink;
      washMat.opacity = blink ? 0.25 : 0.35;
    },
  };
}

/** A yellow-and-black warning sign, `w` × `h`, on a steel plate: a hazard triangle and the words. */
export function warningSign(lines: string[], w: number, h: number): THREE.Group {
  const g = new THREE.Group();
  const px = 360;
  const tex = canvasTexture(Math.round(w * px), Math.round(h * px), (c) => {
    const W = w * px;
    const H = h * px;
    c.fillStyle = '#ffd23f';
    c.fillRect(0, 0, W, H);
    // Hazard stripes along the top and bottom.
    c.save();
    for (const y0 of [0, H - 26]) {
      c.beginPath();
      c.rect(0, y0, W, 26);
      c.clip();
      c.fillStyle = '#1d1d1d';
      for (let x = -40; x < W + 40; x += 36) {
        c.beginPath();
        c.moveTo(x, y0 + 26);
        c.lineTo(x + 18, y0 + 26);
        c.lineTo(x + 44, y0);
        c.lineTo(x + 26, y0);
        c.closePath();
        c.fill();
      }
      c.restore();
      c.save();
    }
    c.restore();
    // The triangle with its "!".
    const ty = 42;
    const ts = Math.min(W * 0.32, 96);
    c.fillStyle = '#1d1d1d';
    c.beginPath();
    c.moveTo(W / 2, ty);
    c.lineTo(W / 2 + ts / 2, ty + ts * 0.86);
    c.lineTo(W / 2 - ts / 2, ty + ts * 0.86);
    c.closePath();
    c.fill();
    c.fillStyle = '#ffd23f';
    c.fillRect(W / 2 - 5, ty + ts * 0.3, 10, ts * 0.32);
    c.fillRect(W / 2 - 5, ty + ts * 0.68, 10, 10);
    // The words, as big as fit.
    c.fillStyle = '#1d1d1d';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const top = ty + ts * 0.86 + 14;
    const lh = (H - 30 - top) / lines.length;
    lines.forEach((l, i) => {
      let size = lh * 0.8;
      c.font = `bold ${size}px ${STENCIL}`;
      while (c.measureText(l).width > W - 30 && size > 8) {
        size -= 2;
        c.font = `bold ${size}px ${STENCIL}`;
      }
      c.fillText(l, W / 2, top + (i + 0.5) * lh);
    });
  });
  g.add(mesh(new THREE.BoxGeometry(w + 0.04, h + 0.04, 0.02), toon(STEEL_DARK), 0, 0, 0.01, false));
  g.add(mesh(new THREE.PlaneGeometry(w, h), painted(tex), 0, 0, 0.022, false));
  for (const x of [-1, 1]) for (const y of [-1, 1]) g.add(mesh(new THREE.SphereGeometry(0.012, 6, 4), toon(STEEL), x * (w / 2 - 0.03), y * (h / 2 - 0.03), 0.025, false));
  return g;
}
