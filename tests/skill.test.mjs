// Task 29: the skill entries (Claude Code and Agent Skills), the bootstrap they share, how they are installed and
// kept up to date, the Claude Code plugin and marketplace, and the development link.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, lstatSync, mkdirSync, readFileSync, readlinkSync, realpathSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { doctor } from '../cli/commands/doctor.mjs';
import { libRoot } from '../lib/home.mjs';
import { bootstrapDrift, defaultEntries, ENTRIES, entryPath, entryStatus, installEntry, pickEntries, uninstallEntry } from '../lib/skills.mjs';
import { tmpDir } from './helpers/index.mjs';

const ROOT = libRoot();
const isWindows = process.platform === 'win32';
const CLI = join(ROOT, 'cli', 'scenedesk.mjs');
const [AGENTS, CLAUDE] = ENTRIES;

let bare;
/** A bare clone of this repository's committed state, made once. */
function bareClone() {
  if (bare) return bare;
  bare = join(tmpDir('bare'), 'scenedesk.git');
  const r = spawnSync('git', ['clone', '--quiet', '--bare', ROOT, bare], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  return bare;
}

/** Run bootstrap.sh with these variables (HOME is always a fresh folder, and nothing is fetched from the network
 * unless SCENEDESK_REPO is given); its output, last line and whether it cloned. */
function bootstrap(vars, args = []) {
  const env = { ...process.env, HOME: tmpDir('user home'), SCENEDESK_REPO: '', ...vars };
  const r = spawnSync('/bin/sh', [join(ROOT, 'skill', 'bootstrap.sh'), ...args], { encoding: 'utf8', env });
  const lines = r.stdout.trim().split('\n');
  return { status: r.status, stdout: r.stdout, stderr: r.stderr, lastLine: lines.at(-1), cloned: /^cloned the scenedesk library/m.test(r.stdout) };
}

/** Run `scenedesk skill …` with HOME pointing at `home`. */
function skill(home, ...args) {
  const r = spawnSync(process.execPath, [CLI, 'skill', ...args], { encoding: 'utf8', env: { ...process.env, HOME: home } });
  return { status: r.status, stdout: r.stdout, stderr: r.stderr };
}

// ---------------------------------------------------------------- the entries themselves

test('every entry carries the same bootstrap, a short SKILL.md with its trigger, and the three steps', () => {
  assert.deepEqual(bootstrapDrift(), [], 'every entry carries skill/bootstrap.sh byte for byte');
  const descriptions = new Set();
  for (const { source } of ENTRIES) {
    if (!isWindows) assert.ok(statSync(join(ROOT, source, 'bootstrap.sh')).mode & 0o100, `${source}/bootstrap.sh is executable`);
    const text = readFileSync(join(ROOT, source, 'SKILL.md'), 'utf8');
    assert.ok(Buffer.byteLength(text) <= 2048, `${source}/SKILL.md is at most 2 KB`);
    const front = text.match(/^---\n([\s\S]*?)\n---\n/)?.[1] ?? '';
    assert.match(front, /^name: scenedesk$/m);
    assert.match(front, /^description: .*\bvideo\b.*$/m);
    descriptions.add(front.match(/^description: (.*)$/m)[1]);
    for (const step of [/bootstrap\.sh/, /bootstrap\.sh update/, /setup --yes/, /\$SCENEDESK\/AGENTS\.md/, /never inside `\$SCENEDESK`/]) assert.match(text, step, `${source}: ${step}`);
  }
  assert.equal(descriptions.size, 1, 'every host is woken by the same description');
  assert.match(readFileSync(join(ROOT, CLAUDE.source, 'SKILL.md'), 'utf8'), /\$\{CLAUDE_SKILL_DIR\}\/bootstrap\.sh/);
});

test('the Claude Code plugin and the marketplace that lists it agree with the package', () => {
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
  const plugin = JSON.parse(readFileSync(join(ROOT, 'skill', 'claude-code', '.claude-plugin', 'plugin.json'), 'utf8'));
  assert.deepEqual([plugin.name, typeof plugin.description, typeof plugin.author?.name], ['scenedesk', 'string', 'string']);
  assert.equal(plugin.version, pkg.version);
  assert.equal(plugin.license, pkg.license);
  assert.ok(existsSync(join(ROOT, 'skill', 'claude-code', 'skills', 'scenedesk', 'SKILL.md')), 'the plugin holds the skill');
  const market = JSON.parse(readFileSync(join(ROOT, '.claude-plugin', 'marketplace.json'), 'utf8'));
  assert.equal(typeof market.owner?.name, 'string');
  assert.equal(market.plugins.length, 1);
  const [listed] = market.plugins;
  assert.equal(listed.name, plugin.name);
  assert.equal(listed.version, pkg.version);
  assert.ok(existsSync(join(ROOT, listed.source, '.claude-plugin', 'plugin.json')), 'the marketplace points at the plugin folder');
});

// ---------------------------------------------------------------- installing and keeping up to date

test('install copies an entry, status follows it from current to stale and back, uninstall removes it', { skip: isWindows }, () => {
  const base = tmpDir('home with spaces 家');
  assert.equal(entryStatus(AGENTS, { base }).state, 'missing');
  assert.equal(installEntry(AGENTS, { base }).action, 'installed');
  const path = entryPath(AGENTS, base);
  assert.equal(path, join(base, '.agents', 'skills', 'scenedesk'));
  assert.ok(lstatSync(path).isDirectory() && !lstatSync(path).isSymbolicLink(), 'a copy, never a link');
  assert.ok(statSync(join(path, 'bootstrap.sh')).mode & 0o100, 'bootstrap.sh stays executable');
  assert.equal(entryStatus(AGENTS, { base }).state, 'current');
  assert.equal(installEntry(AGENTS, { base }).action, 'unchanged');

  writeFileSync(join(path, 'SKILL.md'), `${readFileSync(join(path, 'SKILL.md'), 'utf8')}\nedited\n`);
  writeFileSync(join(path, 'notes.txt'), 'extra');
  chmodSync(join(path, 'bootstrap.sh'), 0o644);
  const stale = entryStatus(AGENTS, { base });
  assert.equal(stale.state, 'stale');
  assert.deepEqual(stale.differs, ['SKILL.md', 'bootstrap.sh', 'notes.txt']);
  assert.equal(installEntry(AGENTS, { base }).action, 'updated');
  assert.equal(entryStatus(AGENTS, { base }).state, 'current');
  assert.equal(existsSync(join(path, 'notes.txt')), false, 'the copy is the library entry exactly');
  assert.deepEqual(
    [...new Set(spawnSync('ls', ['-a', join(base, '.agents', 'skills')], { encoding: 'utf8' }).stdout.split('\n').filter(Boolean))],
    ['.', '..', 'scenedesk'],
    'no half-made or old copy is left beside it',
  );

  assert.equal(uninstallEntry(AGENTS, { base }).action, 'removed');
  assert.equal(existsSync(path), false);
  assert.equal(uninstallEntry(AGENTS, { base }).action, 'absent');
});

test('a folder that is not a scenedesk entry is left alone unless forced; a link to the library counts as current', { skip: isWindows }, () => {
  const base = tmpDir('home');
  const path = entryPath(CLAUDE, base);
  mkdirSync(path, { recursive: true });
  writeFileSync(join(path, 'SKILL.md'), '---\nname: something-else\ndescription: mine\n---\n');
  assert.equal(entryStatus(CLAUDE, { base }).state, 'foreign');
  assert.equal(installEntry(CLAUDE, { base }).action, 'skipped');
  assert.equal(uninstallEntry(CLAUDE, { base }).action, 'skipped');
  assert.match(readFileSync(join(path, 'SKILL.md'), 'utf8'), /something-else/, 'untouched');
  assert.equal(installEntry(CLAUDE, { base, force: true }).action, 'updated');
  assert.equal(entryStatus(CLAUDE, { base }).state, 'current');

  const linked = tmpDir('linked home');
  mkdirSync(join(linked, '.agents', 'skills'), { recursive: true });
  symlinkSync(join(ROOT, AGENTS.source), entryPath(AGENTS, linked));
  assert.equal(entryStatus(AGENTS, { base: linked }).state, 'linked');
  assert.equal(installEntry(AGENTS, { base: linked }).action, 'skipped');
  assert.equal(uninstallEntry(AGENTS, { base: linked }).action, 'removed');
  assert.ok(existsSync(join(ROOT, AGENTS.source, 'SKILL.md')), 'unlinking leaves the library entry alone');
});

test('the entries chosen: --for names them; by default Agent Skills, and Claude Code where a .claude folder is', () => {
  assert.deepEqual(pickEntries('all').map((e) => e.id), ['agents', 'claude']);
  assert.deepEqual(pickEntries('claude').map((e) => e.id), ['claude']);
  assert.throws(() => pickEntries('cursor'), /no skill entry called 'cursor'.*agents, claude/);
  const base = tmpDir('home');
  assert.deepEqual(defaultEntries(base).map((e) => e.id), ['agents']);
  mkdirSync(join(base, '.claude'));
  assert.deepEqual(defaultEntries(base).map((e) => e.id), ['agents', 'claude']);
});

test('scenedesk skill: install, status, --refresh touches only what is installed, --project, uninstall', { skip: isWindows }, () => {
  const home = tmpDir('home');
  let r = skill(home);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^agents\s+not installed/m);
  r = skill(home, 'install', '--refresh');
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout, '', 'nothing installed, nothing refreshed');
  assert.equal(existsSync(join(home, '.agents')), false);

  r = skill(home, 'install');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^agents\s+installed/m);
  assert.doesNotMatch(r.stdout, /^claude/m, 'no .claude folder: Claude Code is not assumed');
  assert.match(r.stdout, /^linked .* to this library/m, 'the entries can find the library they came from');
  assert.equal(realpathSync(join(process.env.SCENEDESK_HOME, 'lib')), realpathSync(ROOT));
  assert.doesNotMatch(skill(home, 'install').stdout, /linked/, 'a library already there is left as it is');
  writeFileSync(join(entryPath(AGENTS, home), 'SKILL.md'), '---\nname: scenedesk\ndescription: an older entry\n---\n');
  r = skill(home, 'status', '--json');
  assert.equal(JSON.parse(r.stdout).entries.find((e) => e.id === 'agents').state, 'stale');
  r = skill(home, 'install', '--refresh');
  assert.match(r.stdout, /^agents\s+updated/m);
  assert.equal(existsSync(entryPath(CLAUDE, home)), false, '--refresh never adds an entry');

  const project = tmpDir('project');
  r = skill(home, 'install', '--for', 'all', '--project', project);
  assert.equal(r.status, 0, r.stderr);
  for (const e of ENTRIES) assert.equal(entryStatus(e, { base: project }).state, 'current');
  r = skill(home, 'uninstall', '--for', 'all', '--project', project);
  assert.equal(r.status, 0, r.stderr);
  for (const e of ENTRIES) assert.equal(existsSync(entryPath(e, project)), false);

  assert.equal(skill(home, 'reinstall').status, 2);
  assert.equal(skill(home, 'status', '--refresh').status, 2);
  assert.equal(skill(home, 'install', '--for', 'cursor').status, 2);
});

test('doctor reports the installed entries, and an out-of-date one only as a warning', { skip: isWindows }, async () => {
  const homeDir = tmpDir('home');
  const env = { PATH: '/nonexistent' };
  const item = async () => (await doctor(env, { homeDir })).items.find((i) => i.name === 'skill');
  let s = await item();
  assert.deepEqual([s.ok, s.optional, s.found], [false, true, undefined]);
  assert.match(s.fix, /skill install/);
  installEntry(AGENTS, { base: homeDir });
  s = await item();
  assert.deepEqual([s.ok, s.found], [true, 'agents current']);
  writeFileSync(join(entryPath(AGENTS, homeDir), 'bootstrap.sh'), '#!/bin/sh\n');
  s = await item();
  assert.deepEqual([s.ok, s.found], [false, 'agents stale']);
  assert.match(s.fix, /skill install --refresh/);
});

// ---------------------------------------------------------------- the bootstrap

test('bootstrap clones from a local bare repo, then is idempotent, and update refreshes the installed entries', { skip: isWindows }, () => {
  const h = tmpDir('scenedesk home');
  const home = tmpDir('user home');
  const first = bootstrap({ SCENEDESK_HOME: h, SCENEDESK_REPO: bareClone(), HOME: home });
  assert.equal(first.status, 0, first.stderr);
  assert.equal(first.cloned, true);
  assert.match(first.stdout, /^(ok|warn|missing|fail|FAIL)\s+node\b/m, 'it ran the doctor');
  assert.equal(first.lastLine, `SCENEDESK=${realpathSync(join(h, 'lib'))}`);
  assert.ok(existsSync(join(h, 'lib', 'AGENTS.md')));
  assert.equal(existsSync(join(home, '.agents')), false, 'finding the library installs no entry');

  // an old copy of the entry, as an earlier library installed it
  const old = entryPath(AGENTS, home);
  mkdirSync(old, { recursive: true });
  writeFileSync(join(old, 'SKILL.md'), '---\nname: scenedesk\ndescription: an older entry\n---\n');
  const again = bootstrap({ SCENEDESK_HOME: h, SCENEDESK_REPO: bareClone(), HOME: home }, ['update']);
  assert.equal(again.status, 0, again.stderr);
  assert.equal(again.cloned, false);
  assert.match(again.stdout, /^agents\s+updated/m);
  assert.match(again.lastLine, /^SCENEDESK=/);
  assert.equal(entryStatus(AGENTS, { base: home, libDir: join(h, 'lib') }).state, 'current');
  assert.equal(existsSync(entryPath(CLAUDE, home)), false, 'update adds no entry that was not there');
});

test('bootstrap with no library and fetching turned off says how to fix it, and installs nothing', { skip: isWindows }, () => {
  const h = tmpDir('home');
  const r = bootstrap({ SCENEDESK_HOME: h });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /SCENEDESK_REPO is empty.*GitHub.*npm run dev-link/);
  assert.match(readFileSync(join(ROOT, 'skill', 'bootstrap.sh'), 'utf8'), /SCENEDESK_REPO-https:\/\/github\.com\/[^/]+\/scenedesk\.git/, 'unset, it clones from GitHub');
  assert.equal(existsSync(join(h, 'lib')), false);
  mkdirSync(join(h, 'lib'));
  writeFileSync(join(h, 'lib', 'notes.txt'), 'mine');
  assert.match(bootstrap({ SCENEDESK_HOME: h, SCENEDESK_REPO: bareClone() }).stderr, /holds no scenedesk library; move it away/);
  assert.equal(readFileSync(join(h, 'lib', 'notes.txt'), 'utf8'), 'mine');
});

test('dev-link points the user library at this working copy, replaces a link, and leaves a real folder alone', { skip: isWindows }, () => {
  const h = tmpDir('home');
  const run = () => spawnSync(process.execPath, [join(ROOT, 'scripts', 'dev-link.mjs')], { encoding: 'utf8', env: { ...process.env, SCENEDESK_HOME: h } });
  let r = run();
  assert.equal(r.status, 0, r.stderr);
  assert.ok(lstatSync(join(h, 'lib')).isSymbolicLink());
  assert.equal(readlinkSync(join(h, 'lib')), ROOT);
  r = run();
  assert.equal(r.status, 0, r.stderr);
  const real = tmpDir('home');
  mkdirSync(join(real, 'lib'));
  r = spawnSync(process.execPath, [join(ROOT, 'scripts', 'dev-link.mjs')], { encoding: 'utf8', env: { ...process.env, SCENEDESK_HOME: real } });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /is a real folder/);
  assert.equal(lstatSync(join(real, 'lib')).isDirectory(), true);
});
