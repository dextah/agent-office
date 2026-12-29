// Fake commands for the tests (a fake `gh`, `claude`, a hook…), written so they run on every platform.
//
// On macOS and Linux a fake is a file with a shebang and the execute bit. Windows ignores both: it runs
// a command by its extension (PATHEXT), so the office's resolveCommand, and cmd.exe, would skip an
// extensionless `gh` and find the real gh.exe instead, or no agent at all. So on Windows each fake also
// gets a `.cmd` twin beside it that runs the same script, the way the office writes its own
// office-workers and office-queue commands (see writeOfficeCommands).
import { chmodSync, existsSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { launchable } from '../src/server/workers/process.js';

export const WIN = process.platform === 'win32';

/**
 * Writes `source` to `file` as an executable fake command and returns `file`. A `#!/usr/bin/env node`
 * script is run with this test's own node; a `#!/bin/sh` one with Git for Windows' sh on Windows.
 */
export function writeFake(file: string, source: string, mode = 0o755): string {
  writeFileSync(file, source, { mode });
  chmodSync(file, mode);
  if (WIN) writeFileSync(`${file}.cmd`, `@${cmdRunner(source)} "${file}" %*\r\n`);
  return file;
}

/** The command line, before the script's own path, that a `.cmd` twin runs a fake with. */
function cmdRunner(source: string): string {
  const shebang = /^#!(.*)$/m.exec(source.split('\n', 1)[0])?.[1].trim() ?? '';
  if (/\bnode\b/.test(shebang)) return `"${process.execPath}"`;
  const sh = gitSh();
  if (!sh) throw new Error(`a "#!${shebang}" fake needs a sh on Windows: install Git for Windows, or write the fake in node`);
  return `"${sh}"`;
}

/**
 * Removes a test's temporary folder. Windows won't delete a folder a running process has as its
 * working directory or holds a file open in, and a worker the test just sent home takes a moment to
 * exit (often its shutdown runs only after this, in a later t.after). So on Windows a folder that's
 * still busy is retried in the background for a few seconds, then left to the temp folder.
 */
export function removeDir(dir: string): void {
  try {
    rmSync(dir, { recursive: true, force: true, maxRetries: WIN ? 2 : 0, retryDelay: 50 });
  } catch (err) {
    if (!WIN || !['EPERM', 'EBUSY', 'ENOTEMPTY'].includes((err as NodeJS.ErrnoException).code ?? '')) throw err;
    let tries = 0;
    const again = () => {
      try {
        rmSync(dir, { recursive: true, force: true });
      } catch {
        if (++tries < 40) setTimeout(again, 100);
      }
    };
    setTimeout(again, 100);
  }
}

let sh: string | null | undefined;

/** Git for Windows' sh.exe, found from git itself, or null where there's none. */
export function gitSh(): string | null {
  if (sh !== undefined) return sh;
  sh = null;
  if (!WIN) return (sh = '/bin/sh');
  try {
    // <git>\mingw64\libexec\git-core → <git>\bin\sh.exe (and usr\bin\sh.exe in newer layouts).
    const core = execFileSync('git', ['--exec-path'], { encoding: 'utf8' }).trim();
    const root = path.resolve(core, '..', '..', '..');
    for (const candidate of [path.join(root, 'bin', 'sh.exe'), path.join(root, 'usr', 'bin', 'sh.exe')]) {
      if (existsSync(candidate)) return (sh = candidate);
    }
  } catch {
    // no git on the PATH
  }
  return sh;
}

/** Runs one of the office's own commands (office-queue, office-workers), its `.cmd` on Windows. */
export function runOfficeCommand(file: string, args: string[]): string {
  const run = launchable(WIN ? `${file}.cmd` : file, args);
  return execFileSync(run.file, run.args, { encoding: 'utf8' });
}
