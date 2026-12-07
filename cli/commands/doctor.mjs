// `scenedesk doctor`: compares this machine with what scenedesk needs, and says how to fix what is missing.
// It only looks. It never installs anything.
import { execFile } from 'node:child_process';
import { accessSync, constants, existsSync, readFileSync, statSync } from 'node:fs';
import { delimiter, join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { libRoot, redact } from '../../lib/home.mjs';
import { sha256 } from '../../lib/hash.mjs';
import { browserFolder, readInstalled } from '../../lib/installed.mjs';
import { venvPythonPath } from '../../lib/py.mjs';
import { ENTRIES, entryStatus, userHome } from '../../lib/skills.mjs';

const execFileAsync = promisify(execFile);
const PROBE_TIMEOUT_MS = 10_000;
const SETUP_FIX = 'run `node cli/scenedesk.mjs setup`';
const UNFINISHED = 'incomplete: setup did not finish it';
const FFMPEG_FIX = 'install ffmpeg 6 or newer, built with libx264, with your package manager';
const PYTHON_FIX = 'install Python 3.11 or newer, or point SCENEDESK_PYTHON at one';
// SCENEDESK_PYTHON comes first; then these, newest-but-proven first. Only 3.11 or newer is accepted.
const PYTHON_COMMANDS = ['python3.12', 'python3.11', 'python3.13', 'python3', 'python'];
const PYTHON_VERSION_CODE = 'import sys; print("%d.%d.%d" % sys.version_info[:3])';

/**
 * @typedef {object} DoctorItem
 * @property {string} name
 * @property {boolean} ok
 * @property {string} [found] what was found, when anything was
 * @property {string} need
 * @property {string} [fix] what to do, when `ok` is false
 * @property {string} [path] the executable or folder that was found
 * @property {boolean} [optional] reported only: it never decides the overall result
 */

/**
 * Check this machine. `env` decides where tools are looked for (its PATH, and SCENEDESK_PYTHON) and is passed
 * to the tools it runs. The venv, the browser and the pinned assets are looked for under `libDir`, the library
 * that is running; the assets are the ones listed in its cli/setup/assets.json. Each of them counts only once
 * `setup` has recorded it in `.setup.json`, so what an interrupted setup left behind does not pass.
 * The skill entries are looked for under `homeDir` (by default the HOME of `env`), and reported only.
 * @param {NodeJS.ProcessEnv} [env]
 * @param {{ libDir?: string, homeDir?: string }} [options]
 * @returns {Promise<{ ok: boolean, items: DoctorItem[] }>}
 */
export async function doctor(env = process.env, { libDir = libRoot(), homeDir = userHome(env) } = {}) {
  const [ffmpeg, ffprobe, python, codex] = await Promise.all([
    checkFfmpeg(env),
    checkFfprobe(env),
    checkPython(env),
    checkCodex(env),
  ]);
  const installed = readInstalled(libDir);
  const items = [checkNode(), ffmpeg, ffprobe, python, checkVenv(libDir, installed), checkBrowser(libDir, installed), checkAssets(libDir, installed), codex, checkSkills(libDir, homeDir)];
  return { ok: items.every((item) => item.ok || item.optional), items };
}

// ---------------------------------------------------------------- the checks

function report(name, need, ok, { found, fix, path, optional } = {}) {
  const item = { name, ok, need };
  if (found !== undefined) item.found = found;
  if (!ok && fix) item.fix = fix;
  if (path) item.path = path;
  if (optional) item.optional = true;
  return item;
}

// This is the node that runs scenedesk, whatever PATH says.
function checkNode() {
  const found = process.versions.node;
  return report('node', '>= 22', Number(found.split('.')[0]) >= 22, {
    found,
    fix: 'install Node 22 or newer (.nvmrc names the version)',
    path: process.execPath,
  });
}

async function checkFfmpeg(env) {
  const need = '>= 6 with libx264';
  const path = findExecutable('ffmpeg', env);
  if (!path) return report('ffmpeg', need, false, { fix: FFMPEG_FIX });
  const version = await readFfVersion(path, env);
  if (!version) return report('ffmpeg', need, false, { found: 'found, but it does not run', fix: FFMPEG_FIX, path });
  if (!version.supported) return report('ffmpeg', need, false, { found: version.label, fix: FFMPEG_FIX, path });
  const encoders = await probe(path, ['-hide_banner', '-encoders'], env);
  const libx264 = encoders.ok && /^\s*V\S*\s+libx264\s/m.test(encoders.stdout); // not libx264rgb
  return report('ffmpeg', need, libx264, {
    found: libx264 ? version.label : `${version.label} without libx264`,
    fix: FFMPEG_FIX,
    path,
  });
}

async function checkFfprobe(env) {
  const need = '>= 6';
  const path = findExecutable('ffprobe', env);
  if (!path) return report('ffprobe', need, false, { fix: FFMPEG_FIX });
  const version = await readFfVersion(path, env);
  if (!version) return report('ffprobe', need, false, { found: 'found, but it does not run', fix: FFMPEG_FIX, path });
  return report('ffprobe', need, version.supported, { found: version.label, fix: FFMPEG_FIX, path });
}

// A release names its version ("6.1.1", "n7.0"). A development build ("N-118000-g…") does not, but libavutil
// 58 first shipped with ffmpeg 6.0, so its library line says enough.
async function readFfVersion(file, env) {
  const r = await probe(file, ['-hide_banner', '-version'], env);
  if (!r.ok) return undefined;
  const label = /\bversion (\S+)/.exec(r.stdout)?.[1];
  const release = /^n?(\d+)\./i.exec(label ?? '');
  const avutil = /^libavutil\s+(\d+)\./m.exec(r.stdout);
  const supported = release ? Number(release[1]) >= 6 : avutil ? Number(avutil[1]) >= 58 : false;
  return { label: label ?? 'unknown version', supported };
}

async function checkPython(env) {
  const need = '>= 3.11';
  const seen = [];
  for (const command of [env.SCENEDESK_PYTHON, ...PYTHON_COMMANDS]) {
    if (!command) continue;
    const path = findExecutable(command, env);
    if (!path) continue;
    const r = await probe(path, ['-I', '-c', PYTHON_VERSION_CODE], env);
    const version = /^(\d+)\.(\d+)\.\d+/.exec(r.stdout.trim());
    if (!r.ok || !version) {
      seen.push(`${command} (does not run)`);
    } else if (Number(version[1]) > 3 || (Number(version[1]) === 3 && Number(version[2]) >= 11)) {
      return report('python', need, true, { found: version[0], path });
    } else {
      seen.push(`${command} ${version[0]}`);
    }
  }
  return report('python', need, false, { found: seen.length ? seen.join(', ') : undefined, fix: PYTHON_FIX });
}

function checkVenv(libDir, installed) {
  const python = venvPythonPath(libDir);
  const there = isExecutableFile(python);
  const lock = join(libDir, 'requirements.lock');
  // setup records the lock it installed; a lock changed since (a pull, a new pin) means other packages are pinned
  const stale = installed.has('venv') && existsSync(lock) && installed.get('venv') !== sha256(readFileSync(lock));
  const ok = there && installed.has('venv') && !stale;
  return report('venv', 'the library Python environment (.venv)', ok, {
    found: ok ? 'installed' : there && stale ? 'out of date: requirements.lock has changed since setup installed it' : there ? UNFINISHED : undefined,
    fix: SETUP_FIX,
    path: ok ? python : undefined,
  });
}

function checkBrowser(libDir, installed) {
  const folder = browserFolder(libDir);
  const ok = folder !== undefined && installed.has('browser');
  return report('browser', 'the pinned headless Chromium (.browsers)', ok, {
    found: ok ? 'installed' : folder ? UNFINISHED : undefined,
    fix: SETUP_FIX,
    path: ok ? folder : undefined,
  });
}

// Whether each file listed in cli/setup/assets.json is in place, and setup has recorded it at the pinned
// SHA-256. Whether its bytes still match the pin is setup's job.
function checkAssets(libDir, installed) {
  const need = 'the pinned fonts and models (cli/setup/assets.json)';
  let entries;
  try {
    entries = JSON.parse(readFileSync(join(libDir, 'cli', 'setup', 'assets.json'), 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT') return report('assets', need, false, { fix: SETUP_FIX });
  }
  if (!Array.isArray(entries)) {
    return report('assets', need, false, { found: 'the asset list cannot be read', fix: 'update or reinstall scenedesk' });
  }
  const present = entries.filter(
    (entry) =>
      typeof entry?.dest === 'string' &&
      typeof entry.sha256 === 'string' &&
      installed.get(entry.id) === entry.sha256 &&
      existsSync(join(libDir, entry.dest)),
  ).length;
  return report('assets', need, present === entries.length, { found: `${present} of ${entries.length} present`, fix: SETUP_FIX });
}

// Reported only. "Working" means `codex --version` runs; an installed but broken CLI is not ok.
async function checkCodex(env) {
  const need = 'optional, for the Codex image provider';
  const path = findExecutable('codex', env);
  if (!path) return report('codex', need, false, { fix: 'install the Codex CLI if you want to use it', optional: true });
  const r = await probe(path, ['--version'], env);
  if (!r.ok) {
    return report('codex', need, false, {
      found: redact(`installed but not working: ${problem(r)}`),
      fix: 'repair or reinstall the Codex CLI',
      path,
      optional: true,
    });
  }
  return report('codex', need, true, { found: redact(r.stdout.trim().split('\n')[0]), path, optional: true });
}

// Reported only. An entry in the user's skill folders that is not a copy of this library's is out of date (an
// older library, or a newer one). With none there, an agent can still use scenedesk through a Claude Code plugin
// or a project's own entry, so this never decides the result.
function checkSkills(libDir, homeDir) {
  const need = 'optional: skill entries in ~/.agents/skills or ~/.claude/skills that match this library';
  let rows;
  try {
    rows = ENTRIES.map((e) => entryStatus(e, { base: homeDir, libDir }));
  } catch (err) {
    return report('skill', need, false, { found: `cannot be read (${err.code ?? 'error'})`, fix: 'run `node cli/scenedesk.mjs skill status`', optional: true });
  }
  const installed = rows.filter((r) => r.state !== 'missing');
  if (installed.length === 0) return report('skill', need, false, { fix: 'run `node cli/scenedesk.mjs skill install` to let your agents use scenedesk', optional: true });
  return report('skill', need, installed.every((r) => r.state !== 'stale'), {
    found: installed.map((r) => `${r.id} ${r.state}`).join(', '),
    fix: 'run `node cli/scenedesk.mjs skill install --refresh`',
    optional: true,
  });
}

// ---------------------------------------------------------------- finding and running tools

function isExecutableFile(file, platform = process.platform) {
  try {
    if (platform !== 'win32') accessSync(file, constants.X_OK);
    return statSync(file).isFile();
  } catch {
    return false;
  }
}

// Resolve a command the way a shell would, but with the PATH of `env` rather than our own. A name with a
// slash is a path. On Windows, PATHEXT extensions (.exe, .cmd, .bat) are tried when the name has none.
export function findExecutable(command, env = process.env, platform = process.platform) {
  const exts =
    platform === 'win32'
      ? ['', ...(env.PATHEXT ?? '.EXE;.CMD;.BAT;.COM').split(';').filter(Boolean).flatMap((e) => [e.toLowerCase(), e.toUpperCase()])]
      : [''];
  const tryFile = (base) => {
    for (const ext of exts) {
      const candidate = ext && !base.toLowerCase().endsWith(ext.toLowerCase()) ? `${base}${ext}` : base;
      if (isExecutableFile(candidate, platform)) return candidate;
    }
    return undefined;
  };
  if (command.includes('/') || (platform === 'win32' && command.includes('\\'))) {
    const found = tryFile(resolve(command));
    return found;
  }
  const pathKey = platform === 'win32' ? Object.keys(env).find((k) => k.toLowerCase() === 'path') ?? 'PATH' : 'PATH';
  const sep = platform === 'win32' ? ';' : delimiter;
  for (const dir of (env[pathKey] ?? '').split(sep)) {
    if (dir === '') continue;
    const found = tryFile(join(dir, command));
    if (found) return found;
  }
  return undefined;
}

async function probe(file, args, env) {
  try {
    const { stdout, stderr } = await execFileAsync(file, args, {
      env,
      timeout: PROBE_TIMEOUT_MS,
      encoding: 'utf8',
      maxBuffer: 16 * 1024 * 1024,
    });
    return { ok: true, stdout, stderr };
  } catch (err) {
    return { ok: false, stdout: String(err.stdout ?? ''), stderr: String(err.stderr ?? ''), error: err };
  }
}

// The line that says what went wrong: an "Error: ..." line if there is one, else the first line.
function problem(r) {
  const lines = `${r.stderr}\n${r.stdout}`.split('\n').map((line) => line.trim()).filter(Boolean);
  const line = lines.find((l) => /^\w*Error:/.test(l)) ?? lines[0] ?? 'it exited with an error';
  return line.length > 160 ? `${line.slice(0, 157)}...` : line;
}

// ---------------------------------------------------------------- the command

function format({ ok, items }) {
  const lines = items.flatMap((item) => {
    const mark = item.ok ? 'ok' : item.optional ? 'warn' : 'FAIL';
    const row = `${mark.padEnd(5)} ${item.name.padEnd(8)} ${item.found ?? 'not found'}  need: ${item.need}`;
    return item.ok || !item.fix ? [row] : [row, `${' '.repeat(15)}fix: ${item.fix}`];
  });
  const failing = items.filter((item) => !item.ok && !item.optional).length;
  lines.push('', ok ? 'Everything scenedesk requires is in place.' : `${failing} required item${failing === 1 ? '' : 's'} to fix.`);
  return `${lines.join('\n')}\n`;
}

/**
 * `scenedesk doctor [--json]`. Exit code 0 when everything required is in place, 1 when not, 2 for a bad option.
 * @param {string[]} [args]
 * @returns {Promise<number>}
 */
export async function run(args = []) {
  const unknown = args.find((arg) => arg !== '--json');
  if (unknown !== undefined) {
    process.stderr.write(`scenedesk doctor: unknown option ${unknown}\nusage: scenedesk doctor [--json]\n`);
    return 2;
  }
  const result = await doctor();
  process.stdout.write(args.includes('--json') ? `${JSON.stringify(result, null, 2)}\n` : format(result));
  return result.ok ? 0 : 1;
}
