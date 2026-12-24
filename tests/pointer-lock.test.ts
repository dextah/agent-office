// Who the mouse belongs to (src/client/player/pointer.ts): a window takes it, a ride to another floor doesn't.
import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { PlayerController } from '../src/client/player/index.js';

/** A player in a page whose browser locks the pointer as Chrome does: later, and only for a click or a page that let go itself. */
function page(t: TestContext) {
  const win = new EventTarget();
  const doc = Object.assign(new EventTarget(), { pointerLockElement: null as unknown, exitPointerLock: () => {} });
  const nav = { userActivation: { isActive: true } };
  for (const [name, value] of [['window', win], ['document', doc], ['navigator', nav]] as const) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, name, previous);
      else Reflect.deleteProperty(globalThis, name);
    });
  }
  let leave = false;
  const change = (el: unknown) => {
    doc.pointerLockElement = el;
    doc.dispatchEvent(new Event('pointerlockchange'));
  };
  const canvas = Object.assign(new EventTarget(), {
    requestPointerLock: async () => {
      const ok = leave || nav.userActivation.isActive;
      leave = false;
      await null;
      if (!ok) throw new Error('refused');
      change(canvas);
    },
  });
  doc.exitPointerLock = () => {
    leave = true;
    void Promise.resolve().then(() => change(null));
  };
  const player = new PlayerController(new THREE.PerspectiveCamera(), canvas as unknown as HTMLElement, []);
  const settle = () => new Promise((r) => setTimeout(r, 5));
  const gesture = (on: boolean) => (nav.userActivation.isActive = on);
  /** What input/focus.ts does when a window opens, and once the last one has closed. */
  const open = () => ((player.enabled = false), player.yieldMouse());
  const close = () => ((player.enabled = true), player.lock());
  /** You press Esc: the browser takes the mouse off the page. */
  const esc = () => ((leave = false), change(null));
  return { player, settle, gesture, open, close, esc };
}

test('picking a floor keeps the mouse for the whole ride, though the controls are off', async (t) => {
  const { player, settle, open } = page(t);
  player.lock();
  await settle();
  open();
  await settle();
  assert.equal(player.locked, false, 'the panel has the mouse');
  // The panel closes and the ride starts at once; the mouse is asked for a tick later.
  player.enabled = false;
  player.lock(true);
  await settle();
  assert.equal(player.hasMouse, true, 'yours on the way');
  const yaw = player.camYaw;
  window.dispatchEvent(Object.assign(new Event('pointermove'), { movementX: 50, movementY: 0 }));
  assert.equal(player.camYaw, yaw, 'but it turns nothing yet');
  player.enabled = true;
  assert.equal(player.hasMouse, true, 'and still yours there');
});

test('a window opening on the way gets the mouse, even with the lock still landing', async (t) => {
  const { player, settle, open, close } = page(t);
  player.enabled = false;
  player.lock();
  open();
  await settle();
  assert.equal(player.locked, false);
  close();
  await settle();
  assert.equal(player.hasMouse, true, 'back once it closes');
});

test('Esc on the way lets go of the mouse, and arriving does not take it back', async (t) => {
  const { player, settle, esc } = page(t);
  player.enabled = false;
  player.lock();
  await settle();
  esc();
  player.enabled = true;
  await settle();
  assert.equal(player.locked, false);
});

test('asking for a new floor earns the mouse for the ride long after the click', async (t) => {
  const { player, settle, gesture, open } = page(t);
  // The first-run panel opens by itself, with no click to take the mouse with.
  gesture(false);
  open();
  await settle();
  // The click on "Add floor" takes it for a moment (see rideLater in core/travel.ts)…
  gesture(true);
  player.yieldMouse();
  await settle();
  assert.equal(player.locked, false, 'the panel still has it');
  // …so when the clone is done, with no click in reach, the ride gets it.
  gesture(false);
  player.enabled = false;
  player.lock();
  await settle();
  assert.equal(player.hasMouse, true);
});

test('switching to third person lets go of a lock still landing', async (t) => {
  const { player, settle } = page(t);
  player.lock();
  player.setView('third');
  await settle();
  assert.equal(player.locked, false);
});

test('a refusal with no click behind it leaves the next click or key able to take the mouse', async (t) => {
  const { player, settle, gesture } = page(t);
  gesture(false);
  player.enabled = false;
  player.lock();
  await settle();
  assert.equal(player.locked, false);
  player.enabled = true;
  assert.equal(player.canLock, true);
  gesture(true);
  player.lock();
  await settle();
  assert.equal(player.hasMouse, true);
});
