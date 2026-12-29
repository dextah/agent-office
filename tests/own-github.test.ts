// Two people in one office, each on their own GitHub: the elevator lists each one's repositories, and
// a floor is cloned, read and fetched as whoever added it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { WIN, removeDir, writeFake } from './fakebin.js';
import { Building, type FloorDef } from '../src/server/building.js';
import { GitHub } from '../src/server/github.js';
import { SignIns, type GhAs } from '../src/server/signins.js';
import { Worktrees } from '../src/server/worktrees.js';

// A stand-in for gh, signed in as $GH_WHO (nobody: the office): it only sees that person's repositories.
const FAKE_GH = `#!/bin/sh
who="\${GH_WHO:-office}"
case "$1 $2" in
  "api --paginate")
    echo "asked" >> "$FAKE_GH/$who.asked"
    for r in "$FAKE_GH/$who"/*.git; do echo "{\\"name\\":\\"$who/$(basename "$r" .git)\\",\\"description\\":\\"\\",\\"private\\":true,\\"pushedAt\\":\\"2026-01-01\\"}"; done
    ;;
  "repo view")
    [ "\${3%%/*}" = "$who" ] || { echo "GraphQL: Could not resolve to a Repository with the name '$3'." >&2; exit 1; }
    echo "{\\"nameWithOwner\\":\\"$3\\",\\"isEmpty\\":false}"
    ;;
  "repo clone")
    [ "\${3%%/*}" = "$who" ] || { echo "Repository not found." >&2; exit 1; }
    git clone -q "$FAKE_GH/$3.git" "$4" && git -C "$4" remote set-url origin "https://github.com/$3.git"
    ;;
esac
`;

function office(t: { after(fn: () => void): void }) {
  const root = mkdtempSync(path.join(tmpdir(), 'agent-office-own-github-'));
  t.after(() => removeDir(root));
  const dataDir = path.join(root, '.agent-office');
  const bin = path.join(root, 'bin');
  const github = path.join(root, 'github');
  const work = path.join(root, 'work');
  for (const d of [dataDir, bin, github]) mkdirSync(d);
  writeFake(path.join(bin, 'gh'), FAKE_GH);
  execFileSync('git', ['init', '-q', work]);
  execFileSync('git', ['-C', work, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '--allow-empty', '-m', 'first']);
  for (const r of ['office/tools', 'ada/game', 'bob/site']) execFileSync('git', ['clone', '-q', '--bare', work, path.join(github, `${r}.git`)]);
  process.env.PATH = `${bin}${path.delimiter}${process.env.PATH}`;
  process.env.FAKE_GH = github;
  delete process.env.GH_WHO;
  const as = (who: string): GhAs => ({ key: `${who}-account`, env: { ...(process.env as Record<string, string>), GH_WHO: who } });
  const asked = (who: string) => readFileSync(path.join(github, `${who}.asked`), 'utf8').trim().split('\n').length;
  return { dataDir, projects: path.join(root, 'projects'), as, asked, work };
}

test("everyone is offered their own GitHub's repositories, never someone else's cached list", async (t) => {
  const { dataDir, projects, as, asked } = office(t);
  const building = new Building(dataDir, projects);
  const names = async (who?: string, refresh = false) => (await building.repos(refresh, who ? as(who) : undefined)).map((r) => r.name);

  assert.deepEqual(await names('ada'), ['ada/game']);
  assert.deepEqual(await names('bob'), ['bob/site']);
  assert.deepEqual(await names(), ['office/tools'], 'without an account: the office machine’s own');
  assert.deepEqual(await names('ada'), ['ada/game']);
  assert.equal(asked('ada'), 1, 'her list is reused');
  await names('ada', true);
  assert.equal(asked('ada'), 2);
  assert.equal(asked('bob'), 1, 'refreshing hers leaves his alone');
});

test('a floor is cloned as whoever adds it, and remembers whose it is after a restart', async (t) => {
  const { dataDir, projects, as } = office(t);
  const building = new Building(dataDir, projects, { clone: { tickMs: 50 } });

  assert.match(String(await building.add('ada/game', 'Bob', () => {}, 'bob-account', as('bob'))), /^Couldn't find ada\/game/, "it's private to Ada");
  assert.match(String(await building.add('ada/game', 'Sam', () => {})), /^Couldn't find ada\/game/, 'nor can the office see it');
  const floor = await building.add('ada/game', 'Ada', () => {}, 'ada-account', as('ada'));
  assert.equal(typeof floor, 'object', String(floor));
  assert.ok(existsSync(path.join(projects, 'ada', 'game', '.git')));
  await building.add('office/tools', 'Sam', () => {});

  const again = new Building(dataDir, projects).list();
  assert.deepEqual(again.map((d: FloorDef) => [d.repo, d.owner]), [['ada/game', 'ada-account'], ['office/tools', undefined]]);
});

test('boards are read as the floor’s owner, and what someone does there is still done as them', async (t) => {
  const { as } = office(t);
  const calls: [string, string | undefined][] = [];
  const runner = async (args: string[], _cwd: string, _timeout?: number, env?: Record<string, string>) => {
    calls.push([args.slice(0, 2).join(' '), env?.GH_WHO]);
    return args[0] === 'api' ? '{"id":"1","author":{"login":"bob"},"body":"hi","createdAt":"","url":""}' : '[]';
  };
  let reader: GhAs | undefined = as('ada');
  const github = new GitHub('/repo', () => {}, () => {}, runner, () => reader);

  await github.refresh();
  assert.ok(calls.length >= 5);
  assert.ok(calls.every(([, who]) => who === 'ada'), JSON.stringify(calls));

  calls.length = 0;
  await github.comment('issue', 1, 'hi', as('bob'));
  assert.deepEqual(calls[0], ['api --method', 'bob']);

  // Its owner signed out (or is gone): back to the office's own.
  await new Promise((r) => setTimeout(r, 20));
  reader = undefined;
  calls.length = 0;
  await github.refresh();
  assert.ok(calls.length >= 5 && calls.every(([, who]) => who === undefined), JSON.stringify(calls));
});

test('a floor is fetched with its owner’s git sign-in', async (t) => {
  const { dataDir, work } = office(t);
  const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' }).trim();
  const branch = git('-C', work, 'rev-parse', '--abbrev-ref', 'HEAD');
  const checkout = path.join(dataDir, 'checkout');
  git('clone', '-q', work, checkout);
  git('-C', work, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '--allow-empty', '-m', 'second');
  // Only the owner's git config knows how to reach the repository.
  git('-C', checkout, 'remote', 'set-url', 'origin', 'https://github.invalid/ada/game.git');
  const config = path.join(dataDir, 'gitconfig');
  // Forward slashes: in a quoted gitconfig value a backslash (all through a Windows path) is an escape.
  writeFileSync(config, `[url "${work.split(path.sep).join('/')}"]\n\tinsteadOf = https://github.invalid/ada/game.git\n`);

  const ada: GhAs = { key: 'ada-account', env: { ...(process.env as Record<string, string>), GIT_CONFIG_GLOBAL: config } };
  await new Worktrees(checkout, () => ada).fetch();
  assert.equal(git('-C', checkout, 'rev-parse', `origin/${branch}`), git('-C', work, 'rev-parse', 'HEAD'));
});

test('the label picker reads as the floor’s owner, and labels change as whoever changes them', async (t) => {
  const { as } = office(t);
  const calls: (string | undefined)[] = [];
  const runner = async (args: string[], _cwd: string, _timeout?: number, env?: Record<string, string>) => {
    calls.push(env?.GH_WHO);
    if (args.includes('DELETE')) throw new Error('Label does not exist');
    return args.includes('--paginate') ? '{"name":"bug","color":"ff0000"}' : '[]';
  };
  const github = new GitHub('/repo', () => {}, () => {}, runner, () => as('ada'));
  assert.deepEqual((await github.repoLabels()).map((l) => l.name), ['bug']);
  assert.deepEqual(calls, ['ada']);

  calls.length = 0;
  // Taken off already: it asks what's left, as the same person.
  assert.deepEqual(await github.setLabels('issue', 1, [], ['bug'], as('bob')), { labels: [] });
  assert.deepEqual(calls.slice(0, 2), ['bob', 'bob']);
});

test('a board that can’t be read says whose sign-in it is, not that it’s yours', async (t) => {
  const { as, projects } = office(t);
  let error: string | undefined;
  const board = (reader: GhAs | string | undefined, says: string) => {
    mkdirSync(projects, { recursive: true });
    writeFileSync(path.join(projects, '..', 'bin', 'gh'), `#!/bin/sh\necho "${says}" >&2\nexit 1\n`);
    return new GitHub(projects, (s) => (error = s.error), () => {}, undefined, () => reader).refreshIssues();
  };
  await board(as('ada'), 'To get started with GitHub CLI, please run: gh auth login');
  assert.match(error ?? '', /^The GitHub sign-in of whoever added this floor stopped working/);
  await board('Sign in to GitHub first', 'Could not resolve to a Repository');
  assert.match(error ?? '', /can't find this repository.*Whoever added this floor isn't signed in to GitHub/);
  await board(undefined, 'Could not resolve to a Repository');
  assert.doesNotMatch(error ?? '', /added this floor/, 'the office’s own floor');
});

test('GitHub not answering doesn’t sign anyone out; a sign-in that stopped working does', async (t) => {
  const { dataDir } = office(t);
  const id = 'aaaaaaaaaaaaaaaa';
  const gh = path.join(dataDir, '..', 'bin', 'gh');
  const answers = (sh: string) => writeFileSync(gh, `#!/bin/sh\n${sh}\n`);
  let role: 'member' | undefined = 'member';
  // The office hands SignIns gh as resolveCommand found it: on Windows, the fake's .cmd.
  const signins = new SignIns(dataDir, null, WIN ? `${gh}.cmd` : gh, () => ({ ...(process.env as Record<string, string>) }), () => role, () => {});
  const key = () => {
    const as = signins.ghAs(id);
    return typeof as === 'object' ? as.key : as;
  };

  answers(`echo '{"login":"ada","id":1,"name":"Ada"}'`);
  await signins.look(id, true);
  const ada = key();
  assert.match(String(ada), new RegExp(`^${id}:`));

  answers('echo "error connecting to api.github.com" >&2; exit 1');
  await signins.look(id, true);
  assert.equal(key(), ada, 'still hers');
  assert.deepEqual([signins.state(id).github.status, signins.state(id).github.who], ['ok', '@ada']);

  answers(`echo '{"login":"grace","id":2,"name":"Grace"}'`);
  await signins.look(id, true);
  assert.notEqual(key(), ada, 'another GitHub account gets a repository list of its own');

  role = undefined;
  assert.match(String(key()), /^Sign in to GitHub first/, 'revoked from the terminal: not used any more, though still on disk');
  assert.equal(signins.claudeReady(id), false);
  role = 'member';

  answers('echo "gh: Bad credentials (HTTP 401)" >&2; exit 1');
  await signins.look(id, true);
  assert.match(String(key()), /^Sign in to GitHub first/);
  assert.equal(signins.state(id).github.status, 'none');
});
