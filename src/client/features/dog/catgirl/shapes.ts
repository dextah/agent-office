import * as THREE from 'three';

// The shapes the cat girl is made of that three doesn't have: hair, and a face drawn on a round head.
// Everything on the head is measured from its middle, and the face looks down +z.

export type V3 = [number, number, number];

/** Half the head's width, height and depth. */
export const HEAD: V3 = [0.2, 0.185, 0.19];

/** The point on the front of the head at (x, y), `lift` out from it. */
function onFace(x: number, y: number, lift: number): THREE.Vector3 {
  const z = HEAD[2] * Math.sqrt(Math.max(0, 1 - (x / HEAD[0]) ** 2 - (y / HEAD[1]) ** 2));
  const n = new THREE.Vector3(x / HEAD[0] ** 2, y / HEAD[1] ** 2, z / HEAD[2] ** 2).normalize();
  return new THREE.Vector3(x, y, z).addScaledVector(n, lift);
}

/** A point on the head blown up `k` times: `around` from the face (toward +x) and `up` from its middle, in radians. */
export function onHead(around: number, up: number, k: number): THREE.Vector3 {
  return new THREE.Vector3(Math.sin(around) * Math.cos(up) * HEAD[0], Math.sin(up) * HEAD[1], Math.cos(around) * Math.cos(up) * HEAD[2]).multiplyScalar(k);
}

function geometry(at: THREE.Vector3[], index: number[], normal?: V3): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at.flatMap((v) => v.toArray()), 3));
  g.setIndex(index);
  // What's drawn on the face is lit all alike, so an eye has no edge of shade running across it.
  if (normal) g.setAttribute('normal', new THREE.Float32BufferAttribute(at.flatMap(() => normal), 3));
  else g.computeVertexNormals();
  return g;
}

const FLAT: V3 = [0, 0.6, 0.8];

/** An oval drawn on the face; `cut` slices its top off there (0 is its middle, 1 leaves it whole). */
export function faceOval(x: number, y: number, w: number, h: number, lift: number, cut = 1): THREE.BufferGeometry {
  const around = 28;
  const rings = 4;
  const at: THREE.Vector3[] = [];
  const index: number[] = [];
  const cy = cut < 1 ? (cut - 1) / 2 : 0;
  for (let r = 0; r <= rings; r++) {
    for (let i = 0; i < around; i++) {
      const a = (i / around) * Math.PI * 2;
      const k = r / rings;
      at.push(onFace(x + Math.cos(a) * w * k, y + (cy + (Math.min(Math.sin(a), cut) - cy) * k) * h, lift));
      if (r === rings) continue;
      const j = (i + 1) % around;
      const [p, q, s, t] = [r * around + i, r * around + j, (r + 1) * around + i, (r + 1) * around + j];
      index.push(p, s, t, p, t, q);
    }
  }
  return geometry(at, index, FLAT);
}

/** A brush stroke on the face through `points`, `w` wide in the middle and `ends` of that at each end. */
export function faceStroke(points: [number, number][], w: number, lift: number, ends: [number, number] = [0.3, 0.3]): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)));
  const n = 16;
  const at: THREE.Vector3[] = [];
  const index: number[] = [];
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    const p = curve.getPoint(k);
    const d = curve.getTangent(k);
    const end = k < 0.5 ? ends[0] : ends[1];
    const half = (w / 2) * (end + (1 - end) * Math.sin(k * Math.PI));
    at.push(onFace(p.x + d.y * half, p.y - d.x * half, lift), onFace(p.x - d.y * half, p.y + d.x * half, lift));
    if (i < n) index.push(i * 2, i * 2 + 2, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 1);
  }
  return geometry(at, index, FLAT);
}

/** A lock of hair down through `points`: flat against the head, fullest a third of the way along, and pointed at the tip. */
export function lock(points: THREE.Vector3[], width: number, thick: number): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const rings = 10;
  const sides = 8;
  const at: THREE.Vector3[] = [];
  const index: number[] = [];
  for (let r = 0; r <= rings; r++) {
    const k = r / rings;
    const p = curve.getPoint(k);
    const along = curve.getTangent(k);
    const out = p.clone().setY(p.y * 0.4).normalize();
    out.addScaledVector(along, -out.dot(along)).normalize();
    const side = new THREE.Vector3().crossVectors(along, out);
    const full = k < 0.35 ? 0.55 + 0.45 * Math.sin((k / 0.35) * (Math.PI / 2)) : Math.cos(((k - 0.35) / 0.65) * (Math.PI / 2)) ** 0.8;
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      at.push(p.clone().addScaledVector(side, Math.cos(a) * width * full).addScaledVector(out, Math.sin(a) * thick * full));
      if (r === rings) continue;
      const j = (i + 1) % sides;
      const [q, s, t, u] = [r * sides + i, r * sides + j, (r + 1) * sides + i, (r + 1) * sides + j];
      index.push(q, t, u, q, u, s);
    }
  }
  return geometry(at, index);
}

/** The hair on the crown and the back of the head: down to the hairline over the face, and to the nape behind. */
export function hairCap(k: number): THREE.BufferGeometry {
  const around = 48;
  const down = 14;
  const at: THREE.Vector3[] = [];
  const index: number[] = [];
  for (let r = 0; r <= down; r++) {
    for (let i = 0; i <= around; i++) {
      const a = (i / around) * Math.PI * 2 - Math.PI;
      const open = THREE.MathUtils.smoothstep(Math.abs(a), 0.85, 1.5);
      const hem = THREE.MathUtils.lerp(0.62, -0.75, open);
      at.push(onHead(a, THREE.MathUtils.lerp(Math.PI / 2, hem, r / down), k));
      if (r === down || i === around) continue;
      const p = r * (around + 1) + i;
      const q = p + around + 1;
      index.push(p, q, q + 1, p, q + 1, p + 1);
    }
  }
  return geometry(at, index);
}

/** A cat's ear standing on its base: a cone gone flat front to back, its tip rounded off and leaning a little back. */
export function catEar(w: number, h: number, d: number): THREE.BufferGeometry {
  const profile = [new THREE.Vector2(1, 0), new THREE.Vector2(0.86, 0.25), new THREE.Vector2(0.62, 0.52), new THREE.Vector2(0.34, 0.8), new THREE.Vector2(0.16, 0.95), new THREE.Vector2(0.001, 1)];
  const g = new THREE.LatheGeometry(profile, 18);
  g.scale(w, h, d);
  return g;
}

/** A heart standing up, facing +z, `size` across. */
export function heart(size: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, -0.5);
  s.bezierCurveTo(-0.2, -0.28, -0.5, -0.08, -0.5, 0.2);
  s.bezierCurveTo(-0.5, 0.52, -0.1, 0.55, 0, 0.26);
  s.bezierCurveTo(0.1, 0.55, 0.5, 0.52, 0.5, 0.2);
  s.bezierCurveTo(0.5, -0.08, 0.2, -0.28, 0, -0.5);
  return new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2, curveSegments: 8 }).translate(0, 0, -0.06).scale(size, size, size);
}
