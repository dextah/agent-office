import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { launchable } from '../src/server/workers/process.js';
import { WIN, removeDir } from './fakebin.js';

// How the office starts a command resolveCommand found. On Windows a .cmd can't be spawned directly,
// and through cmd.exe an argument loses everything after a newline: a shim that only starts one
// program is started as that program instead (see launchable).

const skip = !WIN && 'launching .cmd files is Windows-only';

function folder(t: { after(fn: () => void): void }) {
  const dir = mkdtempSync(path.join(tmpdir(), 'ao-launch-'));
  t.after(() => removeDir(dir));
  return dir;
}

/** A node script that prints its arguments as JSON. */
function echoArgs(dir: string): string {
  const script = path.join(dir, 'echo-args.js');
  writeFileSync(script, 'process.stdout.write(JSON.stringify(process.argv.slice(2)));\n');
  return script;
}

const run = (file: string, args: string[]) => {
  const l = launchable(file, args);
  return { l, out: JSON.parse(execFileSync(l.file, l.args, { encoding: 'utf8', windowsVerbatimArguments: l.windowsVerbatimArguments })) as string[] };
};

test('anything but a .cmd or .bat starts as itself', () => {
  assert.deepEqual(launchable('/usr/bin/claude', ['-p', 'x']), { file: '/usr/bin/claude', args: ['-p', 'x'] });
  assert.deepEqual(launchable('C:\\tools\\claude.exe', ['-p']), { file: 'C:\\tools\\claude.exe', args: ['-p'] });
});

test("an npm shim starts its script with node, and a prompt over several lines arrives whole", { skip }, (t) => {
  const dir = folder(t);
  const script = echoArgs(dir);
  mkdirSync(path.join(dir, 'node_modules', 'cli'), { recursive: true });
  writeFileSync(path.join(dir, 'node_modules', 'cli', 'cli.js'), `require(${JSON.stringify(script)});\n`);
  // As npm's cmd-shim writes them.
  const shim = path.join(dir, 'cli.cmd');
  writeFileSync(shim, [
    '@ECHO off',
    'GOTO start',
    ':find_dp0',
    'SET dp0=%~dp0',
    'EXIT /b',
    ':start',
    'SETLOCAL',
    'CALL :find_dp0',
    '',
    'IF EXIST "%dp0%\\node.exe" (',
    '  SET "_prog=%dp0%\\node.exe"',
    ') ELSE (',
    '  SET "_prog=node"',
    '  SET PATHEXT=%PATHEXT:;.JS;=;%',
    ')',
    '',
    'endLocal & goto #_undefined_# 2>NUL || title %COMSPEC% & "%_prog%"  "%dp0%\\node_modules\\cli\\cli.js" %*',
    '',
  ].join('\r\n'));
  const prompt = 'Fix the login.\n\nThen run "npm test" & say 100% done';
  const { l, out } = run(shim, ['--model', 'x', '--', prompt]);
  assert.match(l.file, /node(\.exe)?$/i);
  assert.equal(l.windowsVerbatimArguments, undefined);
  assert.deepEqual(out, ['--model', 'x', '--', prompt]);
});

test("a .cmd of the office's own kind (`@\"node.exe\" \"script\" %*`) starts its program", { skip }, (t) => {
  const dir = folder(t);
  const script = echoArgs(dir);
  const shim = path.join(dir, 'office-workers.cmd');
  writeFileSync(shim, `@"${process.execPath}" "${script}" %*\r\n`);
  const { l, out } = run(shim, ['list', 'two\nlines']);
  assert.equal(l.file, process.execPath);
  assert.deepEqual(out, ['list', 'two\nlines']);
});

test('any other batch file goes through cmd.exe with its arguments intact, but a terminal starts it itself', { skip }, (t) => {
  const dir = folder(t);
  const script = echoArgs(dir);
  const bat = path.join(dir, 'with space', 'tool.cmd');
  mkdirSync(path.dirname(bat), { recursive: true });
  writeFileSync(bat, `@echo off\r\nset X=1\r\n"${process.execPath}" "${script}" %*\r\n`);
  const { l, out } = run(bat, ['a b', 'c"d', 'plain']);
  assert.match(l.file, /cmd\.exe$/i);
  assert.equal(l.windowsVerbatimArguments, true);
  assert.deepEqual(out, ['a b', 'c"d', 'plain']);
  assert.deepEqual(launchable(bat, ['x'], { pty: true }), { file: bat, args: ['x'] });
});
