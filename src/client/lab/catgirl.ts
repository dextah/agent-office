// The cat girl lab, for checking her by eye (Vite dev only, it isn't built: http://localhost:5173/lab/catgirl.html).
// One real CatGirl for each thing she does, side by side, lit and outlined like the office. Query params:
//   coat=<n>|all                which of HAIR_COLORS she wears, or all of them side by side (with act=)
//   theme=halloween|christmas   dressed up for a holiday
//   act=<act>                   just that one, close up (see ACTS; crawl and snug are under a desk)
//   face=<radians>              which way she faces: 0 looks at the camera, the default is a little to the side
//   high=<m>                    how high up the camera is
//   proxies=1                   shows the shapes the mouse picks her by
//   t=<seconds>                 steps her to t at 60 fps and draws one frame, for screenshots
// Once it has drawn, window.__ready says how far each one reaches, in her own space.
import * as THREE from 'three';
import type { DogState } from '../../shared/dog';
import { DESKS } from '../../shared/layout';
import { CAT_GIRL, HAIR_COLORS } from '../../shared/pets';
import { CatGirl } from '../features/dog/catgirl';
import { ready, stage } from './stage';

const ACTS = ['stand', 'walk', 'run', 'wag', 'sniff', 'sit', 'bark', 'lie', 'nap', 'crawl', 'snug'] as const;
type Act = (typeof ACTS)[number];
const SPEED: Partial<Record<Act, number>> = { walk: 1.3, run: 3.4, crawl: 1.3 };
const SPACING = 1.1;

const q = new URLSearchParams(location.search);
const themed = q.get('theme');
const theme = themed === 'halloween' || themed === 'christmas' ? themed : null;
const only = ACTS.find((a) => a === q.get('act'));
const coats = q.get('coat') === 'all' ? HAIR_COLORS.map((_, i) => i) : [Number(q.get('coat') ?? 0)];
const face = Number(q.get('face') ?? 0.45);
const stepTo = q.has('t') ? Number(q.get('t')) : null;
const cast = coats.flatMap((coat) => (only ? [only] : ACTS).map((act: Act) => ({ coat, act })));

const { scene, camera, render } = stage(document.getElementById('c') as HTMLCanvasElement);
const aim = () => {
  camera.aspect = innerWidth / innerHeight;
  const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const d = Math.max(0.85 / tan, (cast.length * SPACING) / 2 / (tan * camera.aspect));
  camera.position.set(0, Number(q.get('high') ?? 0.65 + d * 0.12), d);
  camera.lookAt(0, 0.62, 0);
  camera.updateProjectionMatrix();
};
aim();
addEventListener('resize', aim);

const quiet = { bark() {}, yip() {}, nya() {}, purr() {} };
const desk = DESKS[0];
const girls = cast.map(({ coat, act }, i) => {
  const girl = new CatGirl(quiet, () => false);
  girl.setCostume(theme);
  // The ones under a desk have to be by one, as far as she knows; everyone's drawn on her own spot.
  const low = act === 'crawl' || act === 'snug';
  const [x, z] = low ? [desk.x, desk.z] : [0, 0];
  const speed = SPEED[act] ?? 0;
  const state: DogState = {
    name: act,
    coat,
    breed: CAT_GIRL,
    speed,
    elapsed: 0,
    act: speed ? 'stand' : act === 'snug' ? 'wag' : (act as DogState['act']),
    path: speed ? [[x, z], [x + Math.sin(face) * 1e4, z + Math.cos(face) * 1e4]] : [[x, z]],
    face,
    workerId: act === 'bark' ? 'lab' : undefined,
    petBy: act === 'wag' || act === 'snug' ? 'you' : undefined,
  };
  const spot = new THREE.Group();
  spot.position.set((i - (cast.length - 1) / 2) * SPACING - x, 0, -z);
  spot.add(girl.root);
  scene.add(spot);
  if (!speed) girl.sync(state, performance.now());
  return { girl, act, state, speed };
});

const step = (dt: number) => {
  for (const g of girls) {
    // The ones going somewhere set off again every frame, so they keep on the spot.
    if (g.speed) g.girl.sync(g.state, performance.now());
    g.girl.update(dt);
  }
};
function facts() {
  scene.updateMatrixWorld(true);
  const out: Record<string, unknown> = {};
  for (const { girl, act } of girls) {
    const inv = girl.root.matrixWorld.clone().invert();
    const box = new THREE.Box3();
    const v = new THREE.Vector3();
    let meshes = 0;
    girl.parts.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || !(m.material as THREE.Material).visible) return;
      meshes++;
      const n = m.geometry.attributes.position.count;
      for (let i = 0; i < n; i++) box.expandByPoint(m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld).applyMatrix4(inv));
    });
    out[act] = { min: box.min.toArray().map((n) => +n.toFixed(3)), max: box.max.toArray().map((n) => +n.toFixed(3)), meshes };
  }
  ready({ ok: true, posed: out });
}
if (q.get('proxies') === '1') {
  const wire = new THREE.MeshBasicMaterial({ color: '#0077ff', wireframe: true });
  scene.traverse((o) => ((o as THREE.Mesh).material as THREE.Material | undefined)?.visible === false && ((o as THREE.Mesh).material = wire));
}
if (stepTo !== null) {
  for (let i = 0; i < Math.max(1, Math.round(stepTo * 60)); i++) step(1 / 60);
  render();
  facts();
} else {
  let last = performance.now();
  const frame = (now: number) => {
    step(Math.min((now - last) / 1000, 0.1));
    last = now;
    render();
    requestAnimationFrame(frame);
  };
  frame(last);
  facts();
}
