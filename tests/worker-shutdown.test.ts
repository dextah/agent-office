// Once a floor's workers are shut down, whatever was still on its way (a git command, a fetch) must not start anyone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { WIN, removeDir, writeFake } from './fakebin.js';
import { Ledger } from '../src/server/usage.js';
import { WorkerManager } from '../src/server/workers.js';

/** Logs that it started, and goes by itself, so one started by mistake is never left behind. */
const agent = `#!/usr/bin/env node
require('node:fs').appendFileSync(process.env.SHUTDOWN_TEST_LOG, 'started\\n');
setTimeout(() => {}, 5000);
`;

for (const keep of [false, true]) {
  test(`${keep ? 'a restart' : 'closing for good'} refuses new and resumed workers, and one whose worktree was being rebuilt isn't started after it`, { skip: WIN && "Windows won't delete a worktree its worker is running in, so it can't go behind the office's back" }, async (t) => {
    const root = mkdtempSync(path.join(tmpdir(), 'agent-office-shutdown-'));
    const data = path.join(root, 'data');
    const command = path.join(root, 'office-test-agent');
    const log = path.join(root, 'starts.log');
    mkdirSync(data);
    writeFake(command, agent);
    const git = (...args: string[]) => execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...args], { cwd: root });
    git('init', '-q', '-b', 'main');
    git('commit', '-qm', 'init', '--allow-empty');
    process.env.SHUTDOWN_TEST_LOG = log;
    const starts = () => (existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n').length : 0);

    // Never started, so its terminals run in-process: a late one would be a real process.
    const workers = new WorkerManager(root, data, command, [], { url: 'http://127.0.0.1:1', token: '' },
      { update() {}, remove() {}, data() {}, screen() {}, toast() {} },
      new Ledger(data, { pauseHiring: false }, () => {}, () => {}));
    t.after(() => {
      workers.shutdown();
      delete process.env.SHUTDOWN_TEST_LOG;
      removeDir(root);
    });
    const worker = workers.spawn('desk-1', 'test', 'a task', true);
    if (typeof worker === 'string') throw new Error(worker);
    for (let i = 0; i < 100 && !starts(); i++) await new Promise((resolve) => setTimeout(resolve, 50));
    assert.equal(starts(), 1);

    const folder = path.join(root, worker.worktree!.path);
    rmSync(folder, { recursive: true, force: true });
    const rebuilding = workers.rebuild(worker.id);
    assert.ok(!existsSync(folder), 'the rebuild is still waiting on git as the office closes');
    workers.shutdown(keep);
    assert.equal((await rebuilding).rebuilt, true);
    await new Promise((resolve) => setTimeout(resolve, 1000));
    assert.equal(starts(), 1, 'nobody was started after the shutdown');
    assert.match(workers.resume(worker.id) ?? '', /shutting down/);
    assert.match(String(workers.spawn('desk-2', 'test', 'another task')), /shutting down/);

    // The next office still has it, with its worktree back.
    const saved = JSON.parse(readFileSync(path.join(data, 'workers.json'), 'utf8')) as { id: string }[];
    assert.deepEqual(saved.map((w) => w.id), [worker.id]);
    assert.ok(existsSync(folder));
  });
}
