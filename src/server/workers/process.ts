// Starting things for the workers: which shell, where a command is, how to run one without
// blocking the office, and the install's own bin/ scripts and the commands that run them.
import { accessSync, chmodSync, constants, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFile, execFileSync, spawn, type ChildProcess, type ChildProcessWithoutNullStreams, type ExecFileOptionsWithStringEncoding, type SpawnOptionsWithoutStdio } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const WIN = process.platform === 'win32';

/** A script in bin/ of the install this office runs from (src/server/workers under tsx, dist/server/server/workers built). */
export function binScript(name: string): string | undefined {
  let dir = path.dirname(fileURLToPath(import.meta.url));
  // One level deeper than server/ itself, so five tries reach the same folders four did from there.
  for (let i = 0; i < 5; i++, dir = path.dirname(dir)) {
    const file = path.join(dir, 'bin', name);
    if (existsSync(file)) return file;
  }
  return undefined;
}

/** The shell workers get when none is configured: $SHELL on Unix, cmd.exe on Windows. */
export function defaultShell(): string {
  return process.env.SHELL || (WIN ? process.env.COMSPEC || 'cmd.exe' : '/bin/bash');
}

/** How to have the default shell run one command line. */
export function shellRun(line: string): string[] {
  return WIN && !process.env.SHELL ? ['/d', '/s', '/c', line] : ['-l', '-i', '-c', line];
}

export function resolveCommand(cmd: string): string | null {
  // Windows runs files by extension: `claude` is really claude.exe / claude.cmd. An npm shim with
  // no extension is a sh script the console can't run, so only take it when asked for by name.
  const exts = WIN && !path.extname(cmd) ? (process.env.PATHEXT || '.COM;.EXE;.BAT;.CMD').split(';').filter(Boolean) : [''];
  const usable = (p: string): string | null => {
    for (const ext of exts) {
      try {
        accessSync(p + ext, constants.X_OK);
        return p + ext;
      } catch {
        // keep looking
      }
    }
    return null;
  };
  if (cmd.includes('/') || (WIN && cmd.includes('\\'))) {
    const found = usable(cmd);
    return found && path.resolve(found);
  }
  for (const dir of (process.env.PATH || '').split(path.delimiter)) {
    if (!dir) continue;
    const found = usable(path.join(dir, cmd));
    if (found) return found;
  }
  if (WIN && !process.env.SHELL) return null;
  try {
    const found = execFileSync(defaultShell(), ['-l', '-i', '-c', `command -v ${shq(cmd)}`], { encoding: 'utf8', timeout: 5000, stdio: ['ignore', 'pipe', 'ignore'] })
      .trim()
      .split('\n')
      .pop();
    if (found && found.startsWith('/')) return found;
  } catch {
    // fall through
  }
  return null;
}

/** A command to start: what to spawn, and whether Node must pass its arguments as they are (cmd.exe). */
export interface Launch {
  file: string;
  args: string[];
  /** For spawn and execFile on Windows: cmd.exe reads its own command line, not Node's quoting of it. */
  windowsVerbatimArguments?: boolean;
}

/**
 * How to start a command resolveCommand found, with these arguments. Elsewhere that's the command
 * itself. On Windows a `.cmd`/`.bat` (what npm installs a CLI as: codex.cmd, opencode.cmd) can't be
 * spawned directly (Node refuses with EINVAL), and run through cmd.exe it loses every argument after
 * a newline, a multi-line prompt included. Most only start one program (`"%_prog%" "…\cli.js" %*`,
 * or `@"…\node.exe" "script" %*` like the office's own), so that program is what this starts, the
 * arguments untouched. Any other batch file goes through cmd.exe, except in a terminal (`pty`),
 * which can start one itself.
 */
export function launchable(file: string, args: string[], opts: { pty?: boolean } = {}): Launch {
  if (!WIN || !/\.(cmd|bat)$/i.test(file)) return { file, args };
  const shim = shimOf(file);
  if (shim) return { file: shim.file, args: [...shim.pre, ...args] };
  if (opts.pty) return { file, args };
  const comspec = process.env.COMSPEC || 'cmd.exe';
  return { file: comspec, args: ['/d', '/s', '/c', `"${[file, ...args].map(cmdQuote).join(' ')}"`], windowsVerbatimArguments: true };
}

/**
 * How to run a command by name (`gh`, `git`). Elsewhere that's the name itself. On Windows, Node finds
 * a bare name only as a .exe or .com, so a `.cmd` on the PATH is found and started (see launchable).
 */
export function command(cmd: string, args: string[]): Launch {
  if (!WIN) return { file: cmd, args };
  return launchable(resolveCommand(cmd) ?? cmd, args);
}

/** The file and arguments of a launch, to spread into a call that takes them (node-pty's spawn). */
export const argv = (l: Launch): [string, string[]] => [l.file, l.args];

/** spawn() for a command resolveCommand found (see launchable), its stdio all pipes. */
export function spawnResolved(file: string, args: string[], opts: SpawnOptionsWithoutStdio): ChildProcessWithoutNullStreams {
  const l = launchable(file, args);
  return spawn(l.file, l.args, { ...opts, windowsVerbatimArguments: l.windowsVerbatimArguments });
}

/** execFile() for a command resolveCommand found (see launchable). */
export function execResolved(file: string, args: string[], opts: ExecFileOptionsWithStringEncoding, done: (err: Error | null, stdout: string, stderr: string) => void): ChildProcess {
  const l = launchable(file, args);
  return execFile(l.file, l.args, { ...opts, windowsVerbatimArguments: l.windowsVerbatimArguments }, done);
}

/** The one program a `.cmd` shim starts, with the arguments it puts before the caller's, or null. */
function shimOf(file: string): { file: string; pre: string[] } | null {
  let src: string;
  try {
    src = readFileSync(file, 'utf8');
  } catch {
    return null;
  }
  const dir = path.dirname(file);
  const lines = src.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !/^(@?echo off|@?rem\b|::)/i.test(l));
  const line = lines.find((l) => /%\*$/.test(l));
  if (!line) return null;
  // A wrapper of the office's own kind is that line and nothing else; npm's has its `%_prog%` set-up around it.
  const npm = /%_prog%/i.test(line);
  if (!npm && lines.length !== 1) return null;
  const all = [...line.replace(/^@/, '').replace(/%\*$/, '').matchAll(/"([^"]*)"|(\S+)/g)].map((m) => m[1] ?? m[2]);
  // npm's line leads with `endLocal & goto … & "%_prog%" …`: the command starts there.
  const at = npm ? all.findIndex((t) => /^%_prog%$/i.test(t)) : 0;
  if (at < 0) return null;
  const expand = (t: string) => t.replace(/%~?dp0%?\\?/gi, `${dir}${path.sep}`);
  const [prog, ...rest] = all.slice(at);
  const pre = rest.map(expand);
  if (!prog || pre.some((t) => /[%&|<>^]/.test(t))) return null;
  const node = () => (existsSync(path.join(dir, 'node.exe')) ? path.join(dir, 'node.exe') : (resolveCommand('node') ?? process.execPath));
  if (/^%_prog%$/i.test(prog) || /^node(\.exe)?$/i.test(prog)) return { file: node(), pre };
  const exe = expand(prog);
  return path.isAbsolute(exe) && /\.exe$/i.test(exe) && existsSync(exe) ? { file: exe, pre } : null;
}

/**
 * Resolves once a terminal just told to stop is gone, on Windows only (elsewhere at once): Windows
 * won't delete a folder a running process works in, so what's deleted after it has to wait for it.
 * There node-pty holds a kill back, like a write, until the process has printed something, so one
 * that hasn't yet (still starting, or stuck) is ended as a process tree if it isn't gone in a second.
 */
export function exited(proc: { readonly pid: number; onExit(cb: () => void): void } | undefined, timeoutMs = 5000): Promise<void> {
  if (!WIN || !proc) return Promise.resolve();
  return new Promise((resolve) => {
    let gone = false;
    proc.onExit(() => {
      gone = true;
      resolve();
    });
    setTimeout(() => gone || killTree(proc.pid), 1000).unref();
    setTimeout(resolve, timeoutMs).unref();
  });
}

/** Tells a terminal to stop, and resolves once it's gone, as exited() says. */
export function stop(proc: ({ readonly pid: number; onExit(cb: () => void): void; kill(): void }) | undefined): Promise<void> {
  const gone = exited(proc);
  try {
    proc?.kill();
  } catch {
    // already gone
  }
  return gone;
}

/** Ends a process and everything it started, on Windows, which has no process groups to signal. */
export function killTree(pid: number) {
  if (!WIN || !(pid > 0)) return;
  try {
    execFileSync('taskkill', ['/pid', String(Math.trunc(pid)), '/T', '/F'], { stdio: 'ignore', timeout: 10_000, windowsHide: true });
  } catch {
    // gone already
  }
}

/** Quotes one argument for cmd.exe /s /c. */
function cmdQuote(arg: string): string {
  return /^[\w\-.\\/:=]+$/.test(arg) ? arg : `"${arg.replace(/(\\*)"/g, '$1$1\\"').replace(/(\\+)$/, '$1$1')}"`;
}

/** Runs a command without blocking the office (with `env`: as someone else); rejects with the last lines of its stderr. */
export function run(cmd: string, args: string[], cwd: string, timeout = 30_000, env?: Record<string, string>): Promise<string> {
  return new Promise((resolve, reject) => {
    const it = command(cmd, args);
    execFile(it.file, it.args, { windowsVerbatimArguments: it.windowsVerbatimArguments, cwd, encoding: 'utf8', timeout, maxBuffer: 4 * 1024 * 1024, env }, (err, stdout, stderr) => {
      if (err) reject(new Error((stderr || err.message).trim().split('\n').filter(Boolean).slice(-2).join(' ') || `${cmd} failed`));
      else resolve(stdout.trim());
    });
  });
}

export function shq(s: string) {
  return `'${s.replace(/'/g, `'\\''`)}'`;
}

/**
 * Writes the office-queue and office-workers commands into the data dir's bin/, each running its
 * script in bin/ with the office's own node, and returns that directory. Rewritten on every start,
 * so after an upgrade they run the new install's scripts.
 */
export function writeOfficeCommands(dataDir: string): string | undefined {
  const dir = path.join(dataDir, 'bin');
  let wrote = false;
  for (const [name, what] of [['office-queue', "Agent Office's task queue, for the board agents"], ['office-workers', "Agent Office's workers, for every worker"]]) {
    const script = binScript(`${name}.js`);
    if (!script) continue;
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    const file = path.join(dir, name);
    writeFileSync(file, `#!/bin/sh\n# ${what} (see bin/${name}.js).\nexec ${shq(process.execPath)} ${shq(script)} "$@"\n`, { mode: 0o700 });
    chmodSync(file, 0o700);
    // cmd.exe and PowerShell find it by PATHEXT; Git Bash (Claude Code's shell there) runs the sh one.
    if (WIN) writeFileSync(`${file}.cmd`, `@"${process.execPath}" "${script}" %*\r\n`);
    wrote = true;
  }
  return wrote ? dir : undefined;
}
