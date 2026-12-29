import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { removeDir } from './fakebin.js';
import { Ledger } from '../src/server/usage.js';
import { WorkerManager, type WorkerEvents } from '../src/server/workers.js';
import { worktreeIndex } from '../src/server/worktrees.js';
import type { WorkerInfo } from '../src/shared/protocol.js';

// A hire's worktree is checked out without holding the office up, and the worker starts once it's there.

const git = (cwd: string, ...args: string[]) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

/** A git project, and a manager whose agent is a Node script that writes down what it is typed. */
function fixture(t: { after(fn: () => void): void }) {
  const root = mkdtempSync(path.join(tmpdir(), 'ao-hire-checkout-'));
  git(root, 'init', '-q', '-b', 'main');
  git(root, 'config', 'user.email', 'test@example.com');
  git(root, 'config', 'user.name', 'Test');
  git(root, 'config', 'commit.gpgsign', 'false');
  writeFileSync(path.join(root, 'a.txt'), 'a');
  git(root, 'add', '.');
  git(root, 'commit', '-qm', 'init');
  const log = path.join(root, 'typed.log');
  const script = path.join(root, 'agent.mjs');
  // It says something as it starts, as every agent does: on Windows, node-pty holds back what's typed
  // into a ConPTY until the process in it has printed.
  writeFileSync(script, `import { appendFileSync } from 'node:fs'; process.stdout.write('ready\\r\\n'); process.stdin.on('data', (d) => appendFileSync(${JSON.stringify(log)}, d)); setInterval(() => {}, 1000);`);
  const data = path.join(root, '.agent-office');
  mkdirSync(data, { recursive: true });
  const events: WorkerEvents = { update() {}, remove() {}, data() {}, screen() {}, toast() {} };
  const made: WorkerManager[] = [];
  t.after(() => {
    for (const m of made) m.shutdown();
    removeDir(root);
  });
  return {
    root,
    typed: () => (existsSync(log) ? readFileSync(log, 'utf8') : ''),
    manager(update: WorkerEvents['update'] = () => {}) {
      const m = new WorkerManager(root, data, process.execPath, [script], { url: 'http://127.0.0.1:1', token: '' }, { ...events, update }, new Ledger(data, { pauseHiring: false }, () => {}, () => {}));
      made.push(m);
      return m;
    },
  };
}

function hire(w: WorkerManager, desk = 'desk-1'): WorkerInfo {
  const r = w.spawn(desk, 'Ada', 'do-the-task', true);
  if (typeof r === 'string') throw new Error(r);
  return r;
}

const processOf = (w: WorkerManager, id: string) => (w as unknown as { workers: Map<string, { pty?: unknown }> }).workers.get(id)?.pty;

async function waitFor<T>(read: () => T, ok: (v: T) => boolean, timeout = 30_000): Promise<T> {
  const end = Date.now() + timeout;
  let v = read();
  while (!ok(v) && Date.now() < end) {
    await new Promise((r) => setTimeout(r, 25));
    v = read();
  }
  assert.ok(ok(v), 'timed out');
  return v;
}

test("a slow checkout never blocks the office: the hire returns at once, and the project's post-checkout hook still runs", { skip: process.platform === 'win32' }, async (t) => {
  const f = fixture(t);
  const hook = path.join(f.root, '.git', 'hooks', 'post-checkout');
  mkdirSync(path.dirname(hook), { recursive: true });
  // Stands in for a big project on a busy disk: the checkout takes three seconds.
  writeFileSync(hook, '#!/bin/sh\nsleep 3\ntouch hooked\n');
  chmodSync(hook, 0o755);
  const w = f.manager();
  const from = performance.now();
  const info = hire(w);
  const blocked = performance.now() - from;
  assert.ok(blocked < 2000, `the office answered nothing for ${blocked.toFixed(0)} ms`);
  assert.equal(processOf(w, info.id), undefined, 'not started before its files are there');
  await waitFor(() => processOf(w, info.id), Boolean);
  assert.ok(existsSync(path.join(f.root, info.worktree!.path, 'hooked')), 'the hook ran before the agent started');
});

test('a start waiting for its checkout never fires once the office has begun shutting down', async (t) => {
  const f = fixture(t);
  const w = f.manager();
  const info = hire(w);
  assert.equal(processOf(w, info.id), undefined, 'still checking out');
  w.shutdown();
  await w.checkedOut(info.id);
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(processOf(w, info.id), undefined, 'no agent process started after the manager shut down');
  assert.equal(f.typed(), '');
});

test('a message sent while a new hire is still checking out is typed once it starts, exactly once', async (t) => {
  const f = fixture(t);
  const w = f.manager();
  const info = hire(w);
  assert.equal(w.prompt(info.id, 'held-for-checkout', 'Ada'), undefined);
  await waitFor(f.typed, (s) => s.includes('held-for-checkout'));
  assert.equal(f.typed().split('held-for-checkout').length - 1, 1);
});

test('a worker sent home during its checkout leaves no worktree or branch behind', async (t) => {
  const f = fixture(t);
  const w = f.manager();
  const info = hire(w);
  const { note } = await w.kill(info.id);
  assert.equal(note, `Deleted ${info.name}'s worktree and branch ${info.worktree!.branch}`);
  assert.equal(existsSync(path.join(f.root, info.worktree!.path)), false);
  assert.equal(git(f.root, 'branch', '--list', 'office/*'), '');
  assert.equal(f.typed(), '', 'and it never started');
});

test('an office that stopped mid-checkout: the next one finishes it first, then starts the worker', async (t) => {
  const f = fixture(t);
  const before = f.manager();
  const info = hire(before);
  before.shutdown();
  await before.checkedOut(info.id);
  // What a stop partway leaves: no index and no files, so git takes every file as deleted.
  const abs = path.join(f.root, info.worktree!.path);
  rmSync(worktreeIndex(abs)!, { force: true });
  rmSync(path.join(abs, 'a.txt'), { force: true });
  assert.match(git(abs, 'status', '--porcelain'), /^D {2}a\.txt$/m);
  const after = f.manager();
  await after.start();
  assert.equal(processOf(after, info.id), undefined, 'not started in a worktree with no files');
  await after.checkedOut(info.id);
  assert.equal(readFileSync(path.join(abs, 'a.txt'), 'utf8'), 'a');
  assert.equal(git(abs, 'status', '--porcelain'), '', 'every file is back, nothing staged for deletion');
  await waitFor(() => processOf(after, info.id), Boolean);
});

test('everyone sees a new hire at its desk while its files are still being checked out', async (t) => {
  const f = fixture(t);
  const seen: string[] = [];
  const w = f.manager((info) => seen.push(info.id));
  const hired = hire(w);
  assert.ok(seen.includes(hired.id), 'sent out with the hire, not once the checkout is done');
  assert.equal(processOf(w, hired.id), undefined, 'though it has not started yet');
  await waitFor(() => processOf(w, hired.id), (p) => !!p);
});
