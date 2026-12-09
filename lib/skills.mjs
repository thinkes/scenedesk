// The skill entries: the thin folders an agent host loads (SKILL.md and bootstrap.sh) that lead it to this library.
//
// Two standards cover the hosts, so there are two entries:
//   agents  the Agent Skills folder, read by Antigravity, Codex, Cursor, Gemini CLI and others (~/.agents/skills)
//   claude  Claude Code's own folder (~/.claude/skills); skill/claude-code is also a Claude Code plugin
//
// An entry is installed as a copy, never a link, so moving or deleting the working copy cannot break a host.
// The copy is small and rarely changes: everything else is read from the library at run time. When it does
// change, `scenedesk skill install` (or `bootstrap.sh update`, which refreshes what is installed) puts the new
// copy in place, and `scenedesk doctor` says when an installed copy is out of date.
import { chmodSync, copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, statSync, symlinkSync, unlinkSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { home, libRoot } from './home.mjs';

export const SKILL_NAME = 'scenedesk';

/**
 * @typedef {object} Entry
 * @property {'agents' | 'claude'} id
 * @property {string} source the entry's folder in the library
 * @property {string} folder where hosts look for skills, under the user's home or a project
 * @property {string} hosts who reads it
 */

/** @type {readonly Entry[]} */
export const ENTRIES = Object.freeze([
  Object.freeze({ id: 'agents', source: 'skill/agents/scenedesk', folder: '.agents/skills', hosts: 'Antigravity, Codex, Cursor, Gemini CLI and other Agent Skills hosts' }),
  Object.freeze({ id: 'claude', source: 'skill/claude-code/skills/scenedesk', folder: '.claude/skills', hosts: 'Claude Code' }),
]);

/** The home folder hosts read user-level skills from: $HOME (or $USERPROFILE on Windows), as hosts see it. */
export const userHome = (env = process.env) => resolve(env.HOME || env.USERPROFILE || homedir());

/**
 * The entries named by `--for`: one id, a comma-separated list, or `all`.
 * @param {string} spec
 * @returns {Entry[]}
 */
export function pickEntries(spec) {
  const ids = String(spec).split(',').map((s) => s.trim()).filter(Boolean);
  if (ids.includes('all')) return [...ENTRIES];
  return ids.map((id) => {
    const entry = ENTRIES.find((e) => e.id === id);
    if (!entry) throw new Error(`there is no skill entry called '${id}'; there are ${ENTRIES.map((e) => e.id).join(', ')} (or all)`);
    return entry;
  });
}

/** Where an entry goes under `base` (the user's home, or a project folder). */
export const entryPath = (entry, base) => join(resolve(base), entry.folder, SKILL_NAME);

// Every file under a folder, as paths relative to it, sorted.
function filesUnder(dir) {
  const out = [];
  const walk = (rel) => {
    for (const d of readdirSync(join(dir, rel), { withFileTypes: true })) {
      if (d.name === '.DS_Store') continue;
      const r = rel ? join(rel, d.name) : d.name;
      if (d.isDirectory()) walk(r);
      else out.push(r);
    }
  };
  walk('');
  return out.sort();
}

const isExecutable = (file) => (statSync(file).mode & 0o100) !== 0;

/** The name in a SKILL.md's front matter, or undefined. */
export function skillName(file) {
  try {
    const front = /^---\r?\n([\s\S]*?)\r?\n---/.exec(readFileSync(file, 'utf8'))?.[1] ?? '';
    return /^name:\s*["']?([^"'\r\n]+?)["']?\s*$/m.exec(front)?.[1];
  } catch {
    return undefined;
  }
}

/**
 * How an entry stands under `base`:
 *   missing  nothing there
 *   current  a copy of the library's entry, byte for byte (and executable where it is)
 *   linked   a link to the library's own entry folder (a developer's choice; it is always current)
 *   stale    a scenedesk entry that differs from the library's: an older or newer copy, or one edited by hand
 *   foreign  something else is in that place: install leaves it alone unless forced
 * @param {Entry} entry
 * @param {{ base: string, libDir?: string }} where
 * @returns {{ id: string, path: string, state: 'missing' | 'current' | 'linked' | 'stale' | 'foreign', differs?: string[] }}
 */
export function entryStatus(entry, { base, libDir = libRoot() }) {
  const path = entryPath(entry, base);
  const source = join(libDir, entry.source);
  const result = (state, extra = {}) => ({ id: entry.id, path, state, ...extra });
  let st;
  try {
    st = lstatSync(path);
  } catch (err) {
    if (err.code === 'ENOENT') return result('missing');
    throw err;
  }
  if (st.isSymbolicLink()) {
    let real;
    try {
      real = realpathSync(path);
    } catch {
      return result('foreign'); // a broken link
    }
    if (real === realpathSync(source)) return result('linked');
  }
  if (!statSync(path).isDirectory() || skillName(join(path, 'SKILL.md')) !== SKILL_NAME) return result('foreign');
  const want = filesUnder(source);
  const have = filesUnder(path);
  const differs = [...new Set([...want, ...have])].filter((rel) => {
    const a = join(source, rel);
    const b = join(path, rel);
    return !existsSync(a) || !existsSync(b) || !readFileSync(a).equals(readFileSync(b)) || (process.platform !== 'win32' && isExecutable(a) !== isExecutable(b));
  });
  return differs.length ? result('stale', { differs }) : result('current');
}

/**
 * Put a copy of the library's entry in place under `base`, replacing an older copy in one step: the new copy is
 * made beside it and renamed over it, so a host never reads half an entry, and a bootstrap.sh that is running
 * while it is replaced carries on reading the old file.
 * @param {Entry} entry
 * @param {{ base: string, libDir?: string, force?: boolean }} options `force` replaces a foreign folder or a link
 * @returns {{ id: string, path: string, before: string, action: 'installed' | 'updated' | 'unchanged' | 'skipped', reason?: string }}
 */
export function installEntry(entry, { base, libDir = libRoot(), force = false }) {
  const status = entryStatus(entry, { base, libDir });
  const out = (action, reason) => ({ id: entry.id, path: status.path, before: status.state, action, ...(reason ? { reason } : {}) });
  if (status.state === 'current') return out('unchanged');
  if (status.state === 'linked' && !force) return out('skipped', 'a link to this library: always current (--force replaces it with a copy)');
  if (status.state === 'foreign' && !force) return out('skipped', 'something that is not a scenedesk entry is there (--force replaces it)');
  const source = join(libDir, entry.source);
  const { path } = status;
  const tmp = `${path}.scenedesk-new-${process.pid}`;
  const old = `${path}.scenedesk-old-${process.pid}`;
  mkdirSync(dirname(path), { recursive: true });
  rmSync(tmp, { recursive: true, force: true });
  try {
    mkdirSync(tmp);
    for (const rel of filesUnder(source)) {
      mkdirSync(dirname(join(tmp, rel)), { recursive: true });
      copyFileSync(join(source, rel), join(tmp, rel));
      chmodSync(join(tmp, rel), statSync(join(source, rel)).mode & 0o777);
    }
    if (status.state !== 'missing') renameSync(path, old);
    try {
      renameSync(tmp, path);
    } catch (err) {
      if (status.state !== 'missing') renameSync(old, path); // put the old one back
      throw err;
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
  if (status.state !== 'missing') {
    if (lstatSync(old).isSymbolicLink()) unlinkSync(old);
    else rmSync(old, { recursive: true, force: true });
  }
  return out(status.state === 'missing' ? 'installed' : 'updated');
}

/**
 * Take an entry away from under `base`: a copy is removed, a link is unlinked (its target is left alone), and
 * anything that is not a scenedesk entry is left where it is.
 * @param {Entry} entry
 * @param {{ base: string, libDir?: string }} where
 * @returns {{ id: string, path: string, before: string, action: 'removed' | 'absent' | 'skipped', reason?: string }}
 */
export function uninstallEntry(entry, { base, libDir = libRoot() }) {
  const status = entryStatus(entry, { base, libDir });
  const out = (action, reason) => ({ id: entry.id, path: status.path, before: status.state, action, ...(reason ? { reason } : {}) });
  if (status.state === 'missing') return out('absent');
  if (status.state === 'foreign') return out('skipped', 'not a scenedesk entry: left alone');
  if (status.state === 'linked') unlinkSync(status.path);
  else rmSync(status.path, { recursive: true, force: true });
  return out('removed');
}

/**
 * The entries `install` chooses when it is not told: the Agent Skills entry always, and Claude Code's when
 * there is a .claude folder under `base` (Claude Code is installed, or the project uses it).
 * @param {string} base
 * @returns {Entry[]}
 */
export function defaultEntries(base) {
  return ENTRIES.filter((e) => e.id === 'agents' || existsSync(join(resolve(base), '.claude')));
}

/**
 * The entries find the library in <user data>/lib (bootstrap.sh). When nothing is there, point it at this library,
 * as `npm run dev-link` does, so entries installed from a clone kept anywhere find that clone. Anything already
 * there is left as it is.
 * @param {{ libDir?: string }} [options]
 * @returns {{ path: string, state: 'linked' | 'this' | 'other', target?: string }}
 */
export function ensureLibrary({ libDir = libRoot() } = {}) {
  const path = home().lib;
  let target;
  try {
    target = realpathSync(path);
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
    if (lstatSync(path, { throwIfNoEntry: false })) return { path, state: 'other' }; // a broken link: the user's to fix
    mkdirSync(dirname(path), { recursive: true });
    symlinkSync(libDir, path, process.platform === 'win32' ? 'junction' : 'dir');
    return { path, state: 'linked', target: libDir };
  }
  return { path, state: target === realpathSync(libDir) ? 'this' : 'other', target };
}

/**
 * The library's own entries agree with each other: every entry carries a copy of skill/bootstrap.sh, byte for
 * byte, because an installed entry holds only its own folder. Returns the entries whose copy differs.
 * @param {string} [libDir]
 * @returns {string[]}
 */
export function bootstrapDrift(libDir = libRoot()) {
  const drifted = [];
  for (const name of ['bootstrap.sh', 'bootstrap.mjs']) {
    const src = join(libDir, 'skill', name);
    if (!existsSync(src)) continue;
    const original = readFileSync(src);
    for (const e of ENTRIES) {
      const copy = join(libDir, e.source, name);
      if (!existsSync(copy) || !readFileSync(copy).equals(original)) drifted.push(relative(libDir, copy));
    }
  }
  return drifted;
}
