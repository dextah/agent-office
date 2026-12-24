import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import * as THREE from 'three';
import { Dog, type DogEnv } from '../src/server/dog.js';
import { dogHandlers } from '../src/server/ws/handlers/dog.js';
import { DOG_BREEDS, DOG_COATS, dogBreed, dogDefaults, type DogState } from '../src/shared/dog.js';
import { DESKS, DESK_SIZE } from '../src/shared/layout.js';
import { CAT_GIRL, HAIR_COLORS, PET_KINDS, petKind, petWords } from '../src/shared/pets.js';
import type { WorkerInfo } from '../src/shared/protocol.js';
import { deskPoint } from '../src/shared/nav.js';
import { CatGirl, underDesk } from '../src/client/features/dog/catgirl';
import { JOINTS, pose, type Doing } from '../src/client/features/dog/catgirl/poses';
import { CAT_GIRL_VOICE, DOG_VOICE, type PetSounds } from '../src/client/features/dog/voice';

// The cat girl: a floor's pet like any dog as far as the server goes, drawn and heard as herself on the page.

const env: DogEnv = { workers: () => [], people: () => [], send: () => {} };
const floorDir = () => mkdtempSync(path.join(tmpdir(), 'catgirl-'));

test('a floor can pick the cat girl, and she stays, name, hair and all, after a restart', () => {
  const dir = floorDir();
  const sent: DogState[] = [];
  const pet = new Dog('floor-a', dir, { ...env, send: (s) => sent.push(s) });
  assert.equal(pet.setBreed(CAT_GIRL), CAT_GIRL);
  assert.equal(sent.at(-1)?.breed, CAT_GIRL, 'everyone on the floor is told');
  assert.equal(pet.setCoat(3), true);
  assert.equal(pet.rename('Mochi'), 'Mochi');
  pet.stop();
  assert.equal(JSON.parse(readFileSync(path.join(dir, 'dog.json'), 'utf8')).breed, CAT_GIRL);
  const again = new Dog('floor-a', dir, env);
  assert.deepEqual([again.view().breed, again.view().name, again.view().coat], [CAT_GIRL, 'Mochi', 3]);
  // And back to a dog: one pet at a time.
  assert.equal(again.setBreed('corgi'), 'corgi');
  assert.equal(again.view().breed, 'corgi');
  again.stop();
});

test('no floor is dealt her', () => {
  for (let i = 0; i < 2000; i++) assert.ok((DOG_BREEDS as readonly string[]).includes(dogDefaults(`floor-${i}`).breed));
});

test('a kind nobody knows is the pup on the page, and the floor’s own dog in the office', () => {
  for (const odd of ['dragon', '', undefined, null, 7, {}]) assert.equal(petKind(odd), 'pup');
  for (const k of PET_KINDS) assert.equal(petKind(k), k);
  // A page from before her shows a pup.
  assert.equal(dogBreed(CAT_GIRL), 'pup');
  const dir = floorDir();
  writeFileSync(path.join(dir, 'dog.json'), JSON.stringify({ name: 'Rex', breed: 'dragon', coat: 1 }));
  const pet = new Dog('floor-a', dir, env);
  assert.equal(pet.view().breed, dogDefaults('floor-a').breed);
  assert.equal(pet.view().name, 'Rex');
  assert.equal(pet.setBreed('dragon'), undefined);
  assert.equal(pet.view().breed, dogDefaults('floor-a').breed);
  pet.stop();
});

test('she goes to the desk of a worker that needs input, as a dog does', async () => {
  const desk = DESKS[0];
  const worker = { id: 'w1', deskId: desk.id, status: 'needs_input', acked: false } as unknown as WorkerInfo;
  const pet = new Dog('floor-a', floorDir(), { ...env, workers: () => [worker] });
  pet.setBreed(CAT_GIRL);
  pet.onWorker(worker);
  await new Promise((r) => setTimeout(r, 30));
  const s = pet.view();
  pet.stop();
  assert.deepEqual([s.act, s.workerId, s.breed], ['bark', 'w1', CAT_GIRL]);
  const [x, z] = s.path.at(-1)!;
  assert.ok(Math.hypot(x - desk.x, z - desk.z) < 2, 'at its desk');
  assert.ok(!underDesk(x, z), 'with room to stand and wave');
});

test('what the office says about the pet fits what it is', () => {
  const toasts: string[] = [];
  const pet = new Dog('floor-a', floorDir(), env);
  const floor = { dog: pet };
  const ctx = { floorOf: () => floor, toastFloor: (_f: unknown, text: string) => toasts.push(text) } as never;
  const c = { peer: { name: 'Ada', floor: 'floor-a' }, send() {} } as never;
  dogHandlers['dog.name'](ctx, c, { t: 'dog.name', name: 'Mochi' });
  dogHandlers['dog.breed'](ctx, c, { t: 'dog.breed', breed: 'corgi' });
  dogHandlers['dog.coat'](ctx, c, { t: 'dog.coat', coat: 3 });
  dogHandlers['dog.breed'](ctx, c, { t: 'dog.breed', breed: CAT_GIRL });
  dogHandlers['dog.breed'](ctx, c, { t: 'dog.breed', breed: 'dragon' });
  dogHandlers['dog.coat'](ctx, c, { t: 'dog.coat', coat: 0 });
  dogHandlers['dog.coat'](ctx, c, { t: 'dog.coat', coat: 99 });
  dogHandlers['dog.name'](ctx, c, { t: 'dog.name', name: 'Miso' });
  pet.stop();
  assert.deepEqual(toasts, [
    '🐶 Ada named the dog Mochi',
    '🐶 Ada made Mochi a Corgi',
    '🐶 Ada gave Mochi a cream coat',
    '🐱 Ada made Mochi a cat girl',
    '🐱 Ada gave Mochi bubblegum pink hair',
    '🐱 Ada named the cat girl Miso',
  ]);
});

test('she has a hair color for every coat, each with a name', () => {
  assert.equal(HAIR_COLORS.length, DOG_COATS.length);
  assert.equal(petWords(CAT_GIRL).colorNames.length, HAIR_COLORS.length);
});

test('she meows and purrs, a dog barks and yips, and the hints say so', () => {
  const heard: string[] = [];
  const sounds: PetSounds = {
    bark: (_x, _z, n) => heard.push(`bark ${n}`),
    yip: () => heard.push('yip'),
    nya: (_x, _z, n) => heard.push(`nya ${n}`),
    purr: () => heard.push('purr'),
  };
  for (const v of [CAT_GIRL_VOICE, DOG_VOICE]) {
    v.call(sounds, 0, 0, 3);
    v.petted(sounds, 0, 0);
  }
  assert.deepEqual(heard, ['nya 3', 'purr', 'bark 3', 'yip']);
  assert.equal(CAT_GIRL_VOICE.doing('bark', false, 'Ada'), 'calling “Nya!” at Ada: needs input');
  assert.equal(DOG_VOICE.doing('bark', false, 'Ada'), 'barking at Ada: needs input');
  for (const act of ['stand', 'sit', 'lie', 'nap', 'sniff', 'bark', 'wag'] as const) {
    for (const moving of [true, false]) assert.doesNotMatch(CAT_GIRL_VOICE.doing(act, moving, 'Ada', 'Bo'), /dog|bark|wag|trot|woof/i);
  }
});

/** The page's textSprite draws on a canvas; there's none here, and only her body is looked at. */
class Bare extends CatGirl {
  constructor() {
    super({ bark() {}, yip() {}, nya() {}, purr() {} }, () => false);
  }
  /** How far down and up she reaches doing `doing`, `t` seconds in and `p` through a step. */
  reach(doing: Doing, t: number, p: number): [number, number] {
    const { root, joints } = this.parts;
    const at = pose(doing, t, p, 0);
    for (const j of JOINTS) joints[j].rotation.set(...(at.turn[j] ?? [0, 0, 0]), j === 'hips' ? 'YXZ' : 'XYZ');
    joints.hips.position.set(...at.at);
    root.updateMatrixWorld(true);
    let [low, high] = [Infinity, -Infinity];
    const v = new THREE.Vector3();
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || !(m.material as THREE.Material).visible) return;
      for (let i = 0; i < m.geometry.attributes.position.count; i += 3) {
        const { y } = m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld);
        low = Math.min(low, y);
        high = Math.max(high, y);
      }
    });
    return [low, high];
  }
}

test('nothing she does puts her through the floor or up in the air, and under a desk she fits', () => {
  const girl = new Bare();
  const all: Doing[] = ['stand', 'walk', 'run', 'wag', 'sniff', 'sit', 'bark', 'lie', 'nap', 'crawl', 'snug'];
  for (const doing of all) {
    let lowest = Infinity;
    for (let k = 0; k < 6; k++) {
      const [low, high] = girl.reach(doing, k * 0.7, (k / 6) * Math.PI * 2);
      lowest = Math.min(lowest, low);
      assert.ok(low < 0.05, `${doing} keeps to the floor (${low.toFixed(3)})`);
      if (doing === 'nap' || doing === 'crawl' || doing === 'snug') assert.ok(high < DESK_SIZE.height - 0.05, `${doing} is under the desktop (${high.toFixed(3)})`);
    }
    assert.ok(lowest > -0.05, `${doing} isn't through the floor (${lowest.toFixed(3)})`);
  }
});

test('she ducks to nap under a desk, and stands up again once she is out from under it', () => {
  for (const d of DESKS) {
    for (const side of [-1, 1]) {
      assert.ok(underDesk(...deskPoint(d, side * 0.45, 0.15)), 'where the server has it nap');
      assert.ok(!underDesk(...deskPoint(d, side * 0.8, 1.3)), 'where it gets up from');
    }
  }
});
