import type * as THREE from 'three';
import { shade } from '../station/kit';
import { canvasTexture, tilingCanvasTexture } from '../texture';

// The pictures the bunker's surfaces are painted with: poured concrete, the slab, warning stripes,
// riveted steel, shutters, planks, leather, canvas and the war room's map.
//
// They're the bunker's from Panzerplatte's fork of the office (github.com/Panzerplatte/agent-office,
// src/client/world/bunker/, MIT), taking the map's colors here.

/** A little seeded random, so the stains land in the same places every time. */
export function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Soft round blotches of `color`, wrapped round the edges so the texture still tiles. */
function blotches(g: CanvasRenderingContext2D, size: number, rand: () => number, n: number, color: string, r0: number, r1: number, alpha: number) {
  for (let i = 0; i < n; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = r0 + rand() * (r1 - r0);
    for (const dx of [-size, 0, size]) {
      for (const dy of [-size, 0, size]) {
        const grad = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
        grad.addColorStop(0, color);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        g.globalAlpha = alpha * (0.4 + rand() * 0.6);
        g.fillStyle = grad;
        g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
      }
    }
  }
  g.globalAlpha = 1;
}

/** Fine speckle: the sand and the air bubbles in poured concrete. */
function speckle(g: CanvasRenderingContext2D, size: number, rand: () => number, n: number) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = rand() < 0.5 ? 'rgba(40,36,30,0.18)' : 'rgba(255,250,240,0.16)';
    const s = 1 + Math.floor(rand() * 3);
    g.fillRect(rand() * size, rand() * size, s, s);
  }
}

/**
 * Poured concrete, one 512 px tile per 4 m of wall: the boards of the formwork it was cast in (seams
 * across every 0.5 m, and the odd butt joint), rows of tie holes, rusty runs down from them and damp
 * patches. It repeats along the wall; up the wall it spans exactly 4 m.
 */
export function concrete(color: string, seed: number): THREE.CanvasTexture {
  const S = 512;
  return tilingCanvasTexture(S, S, (g) => {
    const rand = seeded(seed);
    g.fillStyle = color;
    g.fillRect(0, 0, S, S);
    blotches(g, S, rand, 26, shade(color, 0.08), 30, 90, 0.5);
    blotches(g, S, rand, 18, shade(color, -0.1), 25, 80, 0.35);
    // The formwork: a board every 64 px (0.5 m), each a slightly different shade.
    for (let row = 0; row < 8; row++) {
      const y = row * 64;
      g.fillStyle = `rgba(${rand() < 0.5 ? '255,250,240' : '50,45,38'},${0.04 + rand() * 0.06})`;
      g.fillRect(0, y, S, 64);
      g.fillStyle = 'rgba(55,50,44,0.38)';
      g.fillRect(0, y, S, 2);
      g.fillStyle = 'rgba(255,250,240,0.18)';
      g.fillRect(0, y + 2, S, 1);
      // Where two boards met end to end.
      const bx = Math.floor(rand() * S);
      g.fillStyle = 'rgba(55,50,44,0.3)';
      g.fillRect(bx, y, 2, 64);
    }
    // Tie holes in a grid, with rust running down from some of them.
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        const x = 64 + col * 128;
        const y = 32 + row * 128;
        if (rand() < 0.45) {
          const run = 30 + rand() * 70;
          const grad = g.createLinearGradient(0, y, 0, y + run);
          grad.addColorStop(0, 'rgba(140,80,40,0.35)');
          grad.addColorStop(1, 'rgba(140,80,40,0)');
          g.fillStyle = grad;
          g.fillRect(x - 3, y, 6, run);
        }
        g.fillStyle = '#5e594f';
        g.beginPath();
        g.arc(x, y, 4.5, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = 'rgba(255,250,240,0.25)';
        g.beginPath();
        g.arc(x + 1, y + 1.5, 4.5, 0, Math.PI);
        g.fill();
      }
    }
    // Damp, darker toward the bottom of the tile.
    const damp = g.createLinearGradient(0, S * 0.55, 0, S);
    damp.addColorStop(0, 'rgba(60,58,50,0)');
    damp.addColorStop(1, 'rgba(60,58,50,0.22)');
    g.fillStyle = damp;
    g.fillRect(0, 0, S, S);
    blotches(g, S, rand, 6, '#5d6650', 20, 50, 0.25);
    speckle(g, S, rand, 2600);
    // A few hairline cracks.
    g.strokeStyle = 'rgba(45,40,35,0.45)';
    g.lineWidth = 1.2;
    for (let i = 0; i < 4; i++) {
      let x = rand() * S;
      let y = rand() * S;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 6; k++) {
        x += (rand() - 0.5) * 30;
        y += 8 + rand() * 14;
        g.lineTo(x, y);
      }
      g.stroke();
    }
  });
}

/**
 * The floor's slab, one tile per 6 m: troweled concrete in squares (the saw cuts every 3 m), oil
 * stains and scuffs, worn where everyone walks.
 */
export function slab(color: string, seed = 11): THREE.CanvasTexture {
  const S = 512;
  return tilingCanvasTexture(S, S, (g) => {
    const rand = seeded(seed);
    g.fillStyle = color;
    g.fillRect(0, 0, S, S);
    blotches(g, S, rand, 30, shade(color, 0.07), 30, 100, 0.5);
    blotches(g, S, rand, 20, shade(color, -0.07), 25, 70, 0.35);
    // Trowel swirls.
    g.strokeStyle = 'rgba(255,250,240,0.05)';
    g.lineWidth = 6;
    for (let i = 0; i < 40; i++) {
      const x = rand() * S;
      const y = rand() * S;
      g.beginPath();
      g.arc(x, y, 20 + rand() * 40, rand() * 6, rand() * 6 + 1.5);
      g.stroke();
    }
    // Oil stains.
    blotches(g, S, rand, 7, '#3c3a33', 12, 38, 0.45);
    speckle(g, S, rand, 3000);
    // The saw cuts: a grid every 256 px (3 m).
    for (const p of [0, 256]) {
      g.fillStyle = 'rgba(45,42,36,0.55)';
      g.fillRect(p, 0, 3, S);
      g.fillRect(0, p, S, 3);
      g.fillStyle = 'rgba(255,250,240,0.12)';
      g.fillRect(p + 3, 0, 1, S);
      g.fillRect(0, p + 3, S, 1);
    }
  });
}

/** Warning stripes, black across `color`, chipped and scuffed: one tile is four times as long as it is high. */
export function hazardStripes(color: string): THREE.CanvasTexture {
  const W = 256;
  const H = 64;
  return tilingCanvasTexture(W, H, (g) => {
    const rand = seeded(5);
    g.fillStyle = color;
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#26241f';
    for (let x = -H; x < W + H; x += 64) {
      g.beginPath();
      g.moveTo(x, H);
      g.lineTo(x + 32, H);
      g.lineTo(x + 32 + H, 0);
      g.lineTo(x + H, 0);
      g.closePath();
      g.fill();
    }
    // Chipped and scuffed: bare concrete showing through here and there.
    for (let i = 0; i < 70; i++) {
      g.fillStyle = `rgba(150,145,135,${0.3 + rand() * 0.5})`;
      g.fillRect(rand() * W, rand() * H, 2 + rand() * 9, 1 + rand() * 4);
    }
    const grime = g.createLinearGradient(0, 0, 0, H);
    grime.addColorStop(0, 'rgba(40,35,30,0)');
    grime.addColorStop(1, 'rgba(40,35,30,0.35)');
    g.fillStyle = grime;
    g.fillRect(0, 0, W, H);
  });
}

/** Painted floor markings, worn: a solid line with scuffs through it (white or yellow, see `color`). */
export function paintedLine(color: string): THREE.CanvasTexture {
  const W = 256;
  const H = 16;
  return tilingCanvasTexture(W, H, (g) => {
    const rand = seeded(color.length * 13);
    g.fillStyle = color;
    g.fillRect(0, 0, W, H);
    // Worn off where feet and trolleys go: transparent gaps and thin patches.
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 60; i++) {
      g.globalAlpha = 0.3 + rand() * 0.7;
      g.fillRect(rand() * W, rand() * H, 2 + rand() * 14, 1 + rand() * 5);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  });
}

/** Steel plate: a dull grey with a riveted border and a few scratches, for doors and frames. */
export function steelPlate(base: string, seed: number): THREE.CanvasTexture {
  const S = 256;
  return tilingCanvasTexture(S, S, (g) => {
    const rand = seeded(seed);
    g.fillStyle = base;
    g.fillRect(0, 0, S, S);
    blotches(g, S, rand, 12, 'rgba(255,255,255,0.6)', 20, 60, 0.08);
    blotches(g, S, rand, 8, '#7a4a28', 6, 20, 0.25);
    g.strokeStyle = 'rgba(255,255,255,0.12)';
    g.lineWidth = 1;
    for (let i = 0; i < 30; i++) {
      const x = rand() * S;
      const y = rand() * S;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (rand() - 0.5) * 40, y + (rand() - 0.5) * 10);
      g.stroke();
    }
    // A seam round the plate, with rivets along it.
    g.strokeStyle = 'rgba(25,28,32,0.6)';
    g.lineWidth = 3;
    g.strokeRect(6, 6, S - 12, S - 12);
    for (let i = 0; i < 8; i++) {
      const p = 16 + i * ((S - 32) / 7);
      for (const [x, y] of [
        [p, 16],
        [p, S - 16],
        [16, p],
        [S - 16, p],
      ]) {
        g.fillStyle = 'rgba(20,22,26,0.55)';
        g.beginPath();
        g.arc(x + 1, y + 1.5, 4, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = 'rgba(220,225,232,0.55)';
        g.beginPath();
        g.arc(x, y, 3.2, 0, Math.PI * 2);
        g.fill();
      }
    }
  });
}

/** Stencil lettering, for crates and signs: a heavy sans where there's no Impact. */
export const STENCIL = 'Impact, "Arial Black", "Helvetica Neue", Arial, sans-serif';

/** A stencilled sign on a plate: `text` in big letters. */
export function stencil(text: string, opts: { bg?: string; color?: string; w?: number; h?: number } = {}): THREE.CanvasTexture {
  const W = opts.w ?? 512;
  const H = opts.h ?? 128;
  return canvasTexture(W, H, (g) => {
    g.fillStyle = opts.bg ?? '#2f3a2c';
    g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(0,0,0,0.4)';
    g.lineWidth = 6;
    g.strokeRect(3, 3, W - 6, H - 6);
    g.fillStyle = opts.color ?? '#f2e6c4';
    g.font = `900 ${Math.round(H * 0.62)}px ${STENCIL}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, W / 2, H / 2 + H * 0.04, W - 40);
    // Worn paint.
    const rand = seeded(text.length * 31);
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 90; i++) {
      g.globalAlpha = 0.2 + rand() * 0.4;
      g.fillRect(rand() * W, rand() * H, 2 + rand() * 6, 1 + rand() * 3);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  });
}

/** A soft round glow, white in the middle, for the pools of lamplight and the bulbs' halos. */
export function glow(): THREE.CanvasTexture {
  const S = 128;
  return canvasTexture(S, S, (g) => {
    const grad = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.35, 'rgba(255,255,255,0.55)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, S, S);
  });
}

/** A rolled-down steel shutter: horizontal slats, a 10 cm one every 64 px, one tile per 1.2 m across. */
export function shutterSlats(): THREE.CanvasTexture {
  const W = 256;
  const H = 256;
  return tilingCanvasTexture(W, H, (g) => {
    const rand = seeded(29);
    g.fillStyle = '#7c848c';
    g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 21.333) {
      const grad = g.createLinearGradient(0, y, 0, y + 21.333);
      grad.addColorStop(0, '#9aa2aa');
      grad.addColorStop(0.55, '#7a828a');
      grad.addColorStop(1, '#4e555c');
      g.fillStyle = grad;
      g.fillRect(0, y, W, 21.333);
      g.fillStyle = 'rgba(25,28,32,0.6)';
      g.fillRect(0, y + 19.5, W, 1.8);
    }
    // Rust and grime.
    blotches(g, W, rand, 10, '#7a4a28', 8, 26, 0.3);
    blotches(g, W, rand, 6, '#2f3134', 20, 50, 0.2);
  });
}

/** Worn workbench planks: long boards with dark seams, grain, knots, scratches and oil stains. */
export function planks(color: string, seed: number): THREE.CanvasTexture {
  return tilingCanvasTexture(512, 256, (g) => {
    const r = seeded(seed);
    const boards = 4;
    const bh = 256 / boards;
    const tones = [color, shade(color, -0.04), shade(color, 0.03), shade(color, -0.02)];
    for (let i = 0; i < boards; i++) {
      g.fillStyle = tones[(i + seed) % tones.length];
      g.fillRect(0, i * bh, 512, bh);
      // Grain: long wavy streaks along the board.
      g.strokeStyle = 'rgba(60,35,18,0.35)';
      g.lineWidth = 1.5;
      for (let k = 0; k < 7; k++) {
        const y = i * bh + 4 + r() * (bh - 8);
        g.beginPath();
        g.moveTo(0, y);
        for (let x = 0; x <= 512; x += 32) g.lineTo(x, y + Math.sin(x / 60 + k) * 2.5);
        g.stroke();
      }
      // A knot or two.
      for (let k = 0; k < 2; k++) {
        if (r() < 0.4) continue;
        const kx = r() * 512;
        const ky = i * bh + bh * (0.3 + r() * 0.4);
        g.fillStyle = 'rgba(70,40,20,0.7)';
        g.beginPath();
        g.ellipse(kx, ky, 9, 5, 0, 0, Math.PI * 2);
        g.fill();
      }
      // The seam between boards.
      g.fillStyle = '#4a2e1a';
      g.fillRect(0, i * bh, 512, 3);
    }
    // Scratches, dents and dark oil rings: years of work on it.
    g.strokeStyle = 'rgba(235,210,170,0.45)';
    g.lineWidth = 1;
    for (let k = 0; k < 26; k++) {
      const x = r() * 512;
      const y = r() * 256;
      const a = r() * Math.PI;
      const l = 10 + r() * 40;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
      g.stroke();
    }
    for (let k = 0; k < 3; k++) {
      g.fillStyle = 'rgba(30,20,10,0.25)';
      g.beginPath();
      g.ellipse(r() * 512, r() * 256, 18 + r() * 22, 12 + r() * 14, r() * 3, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = 'rgba(40,25,12,0.4)';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(r() * 512, r() * 256, 14, 0, Math.PI * 2);
    g.stroke();
  });
}

/** Old cracked leather: a deep brown with lighter worn patches and fine creases. */
export function leather(base: string, seed: number): THREE.CanvasTexture {
  return tilingCanvasTexture(256, 256, (g) => {
    const r = seeded(seed);
    g.fillStyle = base;
    g.fillRect(0, 0, 256, 256);
    for (let k = 0; k < 9; k++) {
      const grd = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      grd.addColorStop(0, 'rgba(255,220,170,0.22)');
      grd.addColorStop(1, 'rgba(255,220,170,0)');
      g.save();
      g.translate(r() * 256, r() * 256);
      g.scale(30 + r() * 50, 20 + r() * 40);
      g.fillStyle = grd;
      g.fillRect(-1, -1, 2, 2);
      g.restore();
    }
    g.strokeStyle = 'rgba(20,10,5,0.35)';
    g.lineWidth = 1;
    for (let k = 0; k < 60; k++) {
      const x = r() * 256;
      const y = r() * 256;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (r() - 0.5) * 18, y + (r() - 0.5) * 18);
      g.stroke();
    }
  });
}

/** Army canvas: olive drab weave, a little faded and stained. */
export function cloth(base: string, seed: number): THREE.CanvasTexture {
  return tilingCanvasTexture(256, 128, (g) => {
    const r = seeded(seed);
    g.fillStyle = base;
    g.fillRect(0, 0, 256, 128);
    g.fillStyle = 'rgba(0,0,0,0.08)';
    for (let y = 0; y < 128; y += 3) g.fillRect(0, y, 256, 1);
    g.fillStyle = 'rgba(255,255,255,0.05)';
    for (let x = 0; x < 256; x += 3) g.fillRect(x, 0, 1, 128);
    for (let k = 0; k < 5; k++) {
      g.fillStyle = `rgba(${r() < 0.5 ? '40,35,20' : '200,190,150'},0.12)`;
      g.beginPath();
      g.ellipse(r() * 256, r() * 128, 10 + r() * 30, 8 + r() * 18, r() * 3, 0, Math.PI * 2);
      g.fill();
    }
  });
}

/**
 * The war room's map: a made-up city from above, with blocks, a river, a park and the main roads, and
 * a grid with letters and numbers round the edge, the way a planning map has.
 */
export function cityMap(): THREE.CanvasTexture {
  return canvasTexture(512, 512, (g) => {
    // The middle of a wide map, as high as the table: what the round table shows of it.
    g.scale(512 / 342, 512 / 342);
    g.translate(-400, 0);
    const r = seeded(7);
    g.fillStyle = '#e9dfc4';
    g.fillRect(0, 0, 1024, 342);
    // City blocks.
    const step = 38;
    for (let x = 30; x < 1024 - 30; x += step) {
      for (let y = 30; y < 342 - 30; y += step) {
        if (r() < 0.12) continue;
        const t = r();
        g.fillStyle = t < 0.1 ? '#b8c99a' : t < 0.55 ? '#d8cba8' : '#cbbd99';
        g.fillRect(x + 4, y + 4, step - 8, step - 8);
      }
    }
    // A park.
    g.fillStyle = '#a9c48a';
    g.fillRect(610, 70, 150, 100);
    g.fillStyle = '#93b276';
    for (let k = 0; k < 18; k++) {
      g.beginPath();
      g.arc(620 + r() * 130, 80 + r() * 80, 4 + r() * 4, 0, Math.PI * 2);
      g.fill();
    }
    // The river, winding across.
    g.strokeStyle = '#8fb8c9';
    g.lineWidth = 26;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-10, 250);
    g.bezierCurveTo(200, 180, 330, 330, 520, 260);
    g.bezierCurveTo(700, 200, 820, 300, 1040, 220);
    g.stroke();
    // Main roads.
    g.strokeStyle = '#f6efe0';
    g.lineWidth = 7;
    for (const [x0, y0, x1, y1] of [
      [0, 110, 1024, 140],
      [300, 0, 340, 342],
      [760, 0, 720, 342],
      [0, 30, 500, 342],
    ]) {
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x1, y1);
      g.stroke();
    }
    // Bridges over the river.
    g.fillStyle = '#7a6a55';
    for (const x of [318, 742]) g.fillRect(x - 8, 220, 16, 60);
    // Marked-up areas: circled in red and blue pencil.
    g.lineWidth = 4;
    for (const [x, y, rad, col] of [
      [200, 90, 46, '#c0392b'],
      [520, 150, 38, '#2e5f9e'],
      [880, 90, 52, '#c0392b'],
    ] as const) {
      g.strokeStyle = col;
      g.beginPath();
      g.ellipse(x, y, rad, rad * 0.75, 0.2, 0, Math.PI * 2);
      g.stroke();
    }
    g.setLineDash([10, 8]);
    g.strokeStyle = '#2e5f9e';
    g.beginPath();
    g.moveTo(200, 90);
    g.quadraticCurveTo(380, 40, 520, 150);
    g.stroke();
    g.setLineDash([]);
    // The grid, with its letters and numbers.
    g.strokeStyle = 'rgba(60,50,35,0.35)';
    g.lineWidth = 1;
    g.fillStyle = '#4a3f2e';
    g.font = '700 16px "Courier New", monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let i = 0; i <= 8; i++) {
      const x = 20 + (i * (1024 - 40)) / 8;
      g.beginPath();
      g.moveTo(x, 20);
      g.lineTo(x, 342 - 20);
      g.stroke();
      if (i < 8) g.fillText(String.fromCharCode(65 + i), x + (1024 - 40) / 16, 10);
    }
    for (let i = 0; i <= 3; i++) {
      const y = 20 + (i * (342 - 40)) / 3;
      g.beginPath();
      g.moveTo(20, y);
      g.lineTo(1024 - 20, y);
      g.stroke();
      if (i < 3) g.fillText(String(i + 1), 10, y + (342 - 40) / 6);
    }
    // A compass rose in the corner, and a worn border.
    g.save();
    g.translate(1024 - 60, 342 - 60);
    g.fillStyle = '#4a3f2e';
    g.beginPath();
    g.moveTo(0, -26);
    g.lineTo(7, 0);
    g.lineTo(0, 26);
    g.lineTo(-7, 0);
    g.closePath();
    g.fill();
    g.fillText('N', 0, -36);
    g.restore();
    g.strokeStyle = '#6b5a40';
    g.lineWidth = 8;
    g.strokeRect(4, 4, 1024 - 8, 342 - 8);
  });
}
