// A worker whose process died before it got going still gets its task when it's woken.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { removeDir, writeFake } from './fakebin.js';
import { Ledger } from '../src/server/usage.js';
import { WorkerManager } from '../src/server/workers.js';

const TASK = 'fix-the-login-page';

/** A manager whose agent (`name` on disk) writes down its arguments and quits at once. */
function office(t: { after(fn: () => void): void }, name = 'claude') {
  const root = mkdtempSync(path.join(tmpdir(), 'ao-resume-task-'));
  const log = path.join(root, 'runs.jsonl');
  const agent = path.join(root, name);
  writeFake(agent, `#!/usr/bin/env node\nif (!process.argv.includes('--output-format')) process.stdout.write('ready\\r\\n');\nif (!process.argv.includes('--output-format')) require('fs').appendFileSync(${JSON.stringify(log)}, JSON.stringify({ args: process.argv.slice(2), token: process.env.AGENT_OFFICE_HOOK_TOKEN }) + '\\n');\nsetTimeout(() => {}, 150);\n`);
  const data = path.join(root, 'data');
  mkdirSync(data);
  const open = () => {
    const w = new WorkerManager(root, data, agent, [], { url: 'http://127.0.0.1:1', token: '' }, { update() {}, remove() {}, data() {}, screen() {}, toast() {} }, new Ledger(data, { pauseHiring: false }, () => {}, () => {}));
    managers.push(w);
    return w;
  };
  const managers: WorkerManager[] = [];
  t.after(() => {
    for (const w of managers) w.shutdown();
    removeDir(root);
  });
  const runs = () => (existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l) as { args: string[]; token: string }) : []);
  /** Waits for run `n` to have started, and for the worker to be down after it. */
  const down = async (w: WorkerManager, id: string, n: number) => {
    for (let i = 0; i < 400 && !(runs().length >= n && w.get(id)?.status === 'exited'); i++) await new Promise((r) => setTimeout(r, 25));
    assert.equal(runs().length, n);
    assert.equal(w.get(id)?.status, 'exited');
    return runs()[n - 1];
  };
  const hire = (w: WorkerManager, desk = 'desk-1') => {
    const r = w.spawn(desk, 'Ada', TASK);
    if (typeof r === 'string') throw new Error(r);
    return r.id;
  };
  return { open, runs, down, hire };
}
const said = (run: { args: string[] }) => run.args.filter((a) => a.includes(TASK) || a.includes('and-the-footer'));

test('a worker that died before its session started is woken with its task, ahead of any message', async (t) => {
  const { open, down, hire } = office(t);
  const w = open();
  const id = hire(w);
  assert.deepEqual(said(await down(w, id, 1)), [TASK]);
  assert.equal(w.resume(id), undefined);
  assert.deepEqual(said(await down(w, id, 2)), [TASK]);
  assert.equal(w.resume(id, 'and-the-footer'), undefined);
  assert.deepEqual(said(await down(w, id, 3)), [`${TASK}\n\nand-the-footer`]);
});

test('a session that started but never got to its task starts over with it; one that did the work does not', async (t) => {
  const { open, runs, down, hire } = office(t);
  const w = open();
  const id = hire(w);
  for (let i = 0; i < 200 && !runs().length; i++) await new Promise((r) => setTimeout(r, 25));
  assert.ok(w.handleHook(id, runs()[0].token, 'SessionStart', { session_id: 'session-1' }));
  await down(w, id, 1);

  // Claude no longer has that conversation, so it quits, and a fresh one takes over.
  assert.equal(w.resume(id), undefined);
  assert.deepEqual(said(await down(w, id, 3)), [TASK]);
  assert.ok(runs()[1].args.includes('--resume'));
  assert.deepEqual(said(runs()[1]), [], 'the session itself is not told twice');

  w.get(id)!.usage = { input: 10, output: 20, cacheRead: 0, cacheWrite: 0, cost: 0, calls: 1 };
  assert.equal(w.resume(id), undefined);
  assert.deepEqual(said(await down(w, id, 5)), [], 'its task is not done over');
  assert.equal(w.resume(id, 'and-the-footer'), undefined);
  assert.deepEqual(said(await down(w, id, 7)), ['and-the-footer'], 'a message is not lost with the conversation');
});

test('an agent that never says it started is not given its task again', async (t) => {
  const { open, down, hire } = office(t, 'my-agent');
  const w = open();
  const id = hire(w);
  await down(w, id, 1);
  assert.equal(w.resume(id), undefined);
  assert.deepEqual(said(await down(w, id, 2)), []);
});
