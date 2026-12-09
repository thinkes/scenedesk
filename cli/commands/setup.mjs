// `scenedesk setup`: puts everything scenedesk needs, and the machine does not have, into the library's own
// folders. That is the Python environment with its pinned packages, the npm packages, the headless browser,
// and the pinned fonts and models. It is the only place scenedesk downloads anything.
//
// It prints how much it will download and stops unless it is given --yes. What it installs, it records in
// .setup.json once the item has been checked, and it takes the record of an item away before installing that
// item anew (see lib/installed.mjs). A run that is interrupted or fails leaves no false claim behind, and
// running it again carries on from there.
import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream, existsSync, readFileSync } from 'node:fs';
import { mkdir, rename, rm, stat } from 'node:fs/promises';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { sha256 } from '../../lib/hash.mjs';
import { libRoot, redact } from '../../lib/home.mjs';
import { browserFolder, forgetInstalled, readInstalled, recordInstalled } from '../../lib/installed.mjs';
import { spawnTracked } from '../../lib/proc.mjs';
import { venvPythonPath } from '../../lib/py.mjs';
import { doctor } from './doctor.mjs';

const USAGE = 'usage: scenedesk setup [--yes] [--only <item>[,<item>...]]';
export const usage = USAGE;
export const summary = "install scenedesk's own pieces: the Python environment, npm packages, headless browser, fonts and models";
const SHA256 = /^[0-9a-f]{64}$/;
const TOOL_OUTPUT_KEPT = 4000; // characters of a failed tool's output that go into the error
const RETRIES = 5; // tries in a row that bring nothing new before a download is given up
const RETRY_PAUSE_MS = 3000;

// What the downloads that assets.json does not list weigh, to the nearest few MB. Measured with the pinned
// packages on macOS with Apple silicon and Python 3.11, so other machines will differ a little.
const APPROX_BYTES = { venv: 145_000_000, npm: 3_000_000, browser: 107_000_000 };

// Each is tried in its own process: PyAV and OpenCV each carry their own copy of ffmpeg's libraries, and the
// two together in one process make macOS print a warning. The helper scripts keep them apart too.
const IMPORT_CHECKS = ['import faster_whisper', 'import fontTools, onnxruntime, PIL, rapidocr'];

// ---------------------------------------------------------------- one pinned file

/**
 * Put one pinned file in place. A file already there that hashes to the pin is left alone ('present').
 * Anything else is downloaded to `<dest>.part`, hashed, and moved to `dest` only if it is the pinned file.
 *
 * A connection that drops is tried again, and each try asks only for the rest of the file, because these files
 * are large and the links to the sites that host them are not always good. What has arrived stays in the
 * `.part` file while tries are left, and after the last one, so running setup again carries on from it. A file
 * that is the wrong one, or too large, or that the server refuses, leaves nothing behind.
 * @param {{ id: string, url: string, sha256: string, dest: string, bytes?: number }} entry `dest` is relative to the library
 * @param {object} [options]
 * @param {string} [options.libDir] the library to install into: the one that is running
 * @param {number} [options.retries] how many tries in a row may bring nothing new before it gives up
 * @param {number} [options.retryPauseMs] the pause before a new try, longer each time nothing came of the last
 * @param {(info: { id: string, reason: string }) => void} [options.onRetry] told before each new try
 * @returns {Promise<'installed' | 'present'>}
 */
export async function fetchPinned(entry, { libDir = libRoot(), retries = RETRIES, retryPauseMs = RETRY_PAUSE_MS, onRetry } = {}) {
  const { id } = entry;
  if (typeof entry.sha256 !== 'string' || !SHA256.test(entry.sha256)) {
    throw new Error(`${id}: sha256 must be 64 lower-case hex digits`);
  }
  const dest = insideLibrary(libDir, entry.dest, id);
  const there = await readPrefix(dest);
  if (there.size > 0 && there.hash.digest('hex') === entry.sha256) return 'present';

  const part = `${dest}.part`;
  let stalled = 0; // tries in a row that brought nothing new
  for (;;) {
    try {
      const { digest, resumed } = await download(entry, part);
      if (digest === entry.sha256) {
        await rename(part, dest);
        return 'installed';
      }
      await rm(part, { force: true });
      if (resumed) continue; // what an earlier try left was not the start of this file: once more, from the beginning
      throw new Error(`${id}: sha256 mismatch: expected ${entry.sha256}, downloaded ${digest}`);
    } catch (err) {
      if (!err.retryable) {
        await rm(part, { force: true });
        throw err;
      }
      stalled = err.gotBytes ? 0 : stalled + 1;
      if (stalled > retries) throw err;
      onRetry?.({ id, reason: err.reason });
      await pause(retryPauseMs * (stalled + 1));
    }
  }
}

const pause = (ms) => new Promise((resolvePause) => setTimeout(resolvePause, ms));

// An asset lands in the library or nowhere: a bad assets.json cannot write elsewhere.
function insideLibrary(libDir, dest, id) {
  const root = resolve(libDir);
  const target = typeof dest === 'string' && dest !== '' && !isAbsolute(dest) ? resolve(root, dest) : undefined;
  const path = target && relative(root, target);
  if (!path || path === '..' || path.startsWith(`..${sep}`) || isAbsolute(path)) {
    throw new Error(`${id}: dest ${JSON.stringify(dest)} is not a path inside the library`);
  }
  return target;
}

// How long a file is and where its hash has got to after reading it all; nothing there is a size of 0.
async function readPrefix(file) {
  const hash = createHash('sha256');
  let size = 0;
  try {
    for await (const chunk of createReadStream(file, { highWaterMark: 1 << 20 })) {
      hash.update(chunk);
      size += chunk.length;
    }
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }
  return { size, hash };
}

const startOver = async (file) => {
  await rm(file, { force: true });
  return { size: 0, hash: createHash('sha256') };
};

const sizeOf = (file) => stat(file).then((info) => info.size, () => 0);

// An error that carries what the retry loop needs to know: `retryable` if another try may succeed, and
// `gotBytes` if this one brought something new.
function failure(message, { cause, ...props }) {
  return Object.assign(new Error(message, cause === undefined ? undefined : { cause }), props);
}

const reason = (err) => err?.cause?.code ?? err?.cause?.message ?? err?.code ?? err?.message ?? String(err);

// One request for the file, from byte `offset` on when that is more than 0. The bytes asked for are the bytes
// of the file, so no compression, whatever the server would like to do.
async function get({ id, url }, offset) {
  const headers = { 'accept-encoding': 'identity' };
  if (offset > 0) headers.range = `bytes=${offset}-`;
  try {
    return await fetch(url, { headers });
  } catch (err) {
    throw failure(`${id}: cannot reach ${url} (${reason(err)})`, { retryable: true, reason: reason(err), cause: err });
  }
}

// Streams the file into `file`, after whatever an earlier try left there, and returns its SHA-256. Redirects
// are followed: GitHub and Hugging Face both send downloads on to a CDN. It gives up as soon as more than the
// pinned size has arrived. `resumed` says that it went on from an earlier part rather than from the start.
async function download(entry, file) {
  const { id, url, bytes } = entry;
  const sized = Number.isSafeInteger(bytes);
  let { size: offset, hash } = await readPrefix(file);
  if (sized && offset > bytes) ({ size: offset, hash } = await startOver(file)); // longer than the file: not the start of it
  if (sized && offset > 0 && offset === bytes) return { digest: hash.digest('hex'), resumed: true }; // an earlier try got it all

  let response = await get(entry, offset);
  if (response.status === 416) {
    // Range Not Satisfiable: the part is longer than the file
    await response.body?.cancel();
    ({ size: offset, hash } = await startOver(file));
    response = await get(entry, 0);
  }
  if (!response.ok) {
    await response.body?.cancel();
    const { status } = response;
    throw failure(`${id}: ${url} answered HTTP ${status}`, {
      retryable: status >= 500 || status === 408 || status === 429,
      reason: `HTTP ${status}`,
    });
  }
  const had = offset; // what the part held when the answer came, which `gotBytes` below is measured against
  const resumed = had > 0 && response.status === 206;
  if (had > 0 && !resumed) ({ size: offset, hash } = await startOver(file)); // the server sent the whole file, not the rest of it

  await mkdir(dirname(file), { recursive: true });
  let received = offset;
  let tooLarge = false;
  const meter = new Transform({
    transform(chunk, _encoding, done) {
      received += chunk.length;
      if (sized && received > bytes) {
        tooLarge = true;
        return done(new Error('larger than pinned'));
      }
      hash.update(chunk);
      return done(null, chunk);
    },
  });
  const source = response.body ? Readable.fromWeb(response.body) : Readable.from([]);
  const out = createWriteStream(file, { flags: resumed ? 'a' : 'w' });
  // A stream that fails by itself is the first to say so; the others are then destroyed with its error. A
  // failure that began at the file (a full disk) will not go away by trying again, one that began on the way
  // in (a dropped connection) may.
  let failedFirst;
  source.once('error', () => {
    failedFirst ??= 'network';
  });
  out.once('error', () => {
    failedFirst ??= 'file';
  });
  try {
    await pipeline(source, meter, out);
  } catch (err) {
    if (tooLarge) throw failure(`${id}: the download is larger than the pinned ${bytes} bytes`, { cause: err });
    if (failedFirst === 'file') throw err;
    // Whether the try got anywhere is what is on disk now, which is where the next one starts.
    throw failure(`${id}: the download was interrupted (${reason(err)}); what arrived is kept, and the next run resumes from it`, {
      retryable: true,
      gotBytes: (await sizeOf(file)) > had,
      reason: reason(err),
      cause: err,
    });
  }
  return { digest: hash.digest('hex'), resumed };
}

// ---------------------------------------------------------------- running tools

/**
 * Run a tool to the end. Its output is not shown unless it fails, and then the end of it goes into the error.
 * The tool is started through the process registry, so Ctrl-C stops it with everything it started.
 */
function exec(what, command, args, { cwd, env, shell = false }) {
  return new Promise((resolveRun, reject) => {
    const child = spawnTracked(command, args, { cwd, env, shell, stdio: ['ignore', 'pipe', 'pipe'] });
    let tail = '';
    const keep = (text) => {
      tail = (tail + text).slice(-TOOL_OUTPUT_KEPT);
    };
    child.stdout.setEncoding('utf8').on('data', keep);
    child.stderr.setEncoding('utf8').on('data', keep);
    child.once('error', (err) => reject(new Error(`${what}: cannot run ${command} (${err.code ?? err.message})`)));
    child.once('close', (code, signal) => {
      if (code === 0) resolveRun();
      else reject(new Error(`${what} failed (${signal ?? `exit code ${code}`})${tail.trim() ? `:\n${tail.trim()}` : ''}`));
    });
  });
}

// ---------------------------------------------------------------- what there is to install

/**
 * One thing setup installs.
 * @typedef {object} Item
 * @property {string} id what --only and .setup.json call it
 * @property {string} label
 * @property {number} bytes what it downloads
 * @property {boolean} [approximate] `bytes` is an estimate
 * @property {boolean} [asset] it is a pinned file from assets.json
 * @property {string[]} needs ids that must be installed first
 * @property {() => string} version what installing it now would install: a hash or a package version
 * @property {() => boolean} inPlace whether it is on disk
 * @property {() => Promise<'installed' | 'present'>} install
 */

function readAssets(libDir) {
  const file = join(libDir, 'cli', 'setup', 'assets.json');
  let assets;
  try {
    assets = JSON.parse(readFileSync(file, 'utf8'));
  } catch (err) {
    throw new Error(`cannot read cli/setup/assets.json (${err.code ?? 'it is not valid JSON'}); update or reinstall scenedesk`);
  }
  if (!Array.isArray(assets)) throw new Error('cli/setup/assets.json is not a list; update or reinstall scenedesk');
  const ids = new Set(['venv', 'npm', 'browser']);
  for (const entry of assets) {
    if (typeof entry?.id !== 'string' || entry.id === '' || ids.has(entry.id)) {
      throw new Error(`cli/setup/assets.json has an entry without a usable, unique id: ${JSON.stringify(entry?.id)}`);
    }
    ids.add(entry.id);
  }
  return assets;
}

const hashOfFile = (file) => sha256(readFileSync(file));

function pinnedPlaywright(libDir) {
  const version = JSON.parse(readFileSync(join(libDir, 'package.json'), 'utf8')).dependencies?.['playwright-core'];
  if (typeof version !== 'string') throw new Error('package.json does not pin playwright-core');
  return version;
}

/** @returns {Item[]} in the order they are installed */
function itemsFor({ libDir, env, assets, say, retryPauseMs }) {
  const at = (...parts) => join(libDir, ...parts);
  const run = (what, command, args, extraEnv = {}, { shell = false } = {}) => exec(what, command, args, { cwd: libDir, env: { ...env, ...extraEnv }, shell });

  return [
    {
      id: 'venv',
      label: 'Python packages in .venv',
      bytes: APPROX_BYTES.venv,
      approximate: true,
      needs: [],
      version: () => hashOfFile(at('requirements.lock')),
      inPlace: () => existsSync(venvPythonPath(libDir)),
      async install() {
        const base = await findPython(env, libDir);
        const python = venvPythonPath(libDir);
        await run('creating the Python environment', base, ['-I', '-m', 'venv', '--clear', at('.venv')]);
        await run('installing the Python packages with pip', python, [
          '-I', '-m', 'pip', 'install',
          '--disable-pip-version-check', '--no-input', '--progress-bar', 'off', '--no-cache-dir',
          '--only-binary', ':all:', // nothing is built from source
          '--require-hashes', '-r', at('requirements.lock'),
        ]);
        for (const code of IMPORT_CHECKS) await run('loading the installed Python packages', python, ['-I', '-c', code]);
        return 'installed';
      },
    },
    {
      id: 'npm',
      label: 'packages in node_modules',
      bytes: APPROX_BYTES.npm,
      approximate: true,
      needs: [],
      version: () => hashOfFile(at('package-lock.json')),
      inPlace: () => existsSync(at('node_modules', 'playwright-core', 'package.json')),
      async install() {
        // On Windows npm is a batch file (npm.cmd), which only cmd.exe can start; the arguments are fixed words.
        const windows = process.platform === 'win32';
        await run('installing the npm packages', windows ? 'npm.cmd' : 'npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund'], {}, { shell: windows });
        return 'installed';
      },
    },
    {
      id: 'browser',
      label: 'headless Chromium in .browsers',
      bytes: APPROX_BYTES.browser,
      approximate: true,
      needs: ['npm'],
      version: () => pinnedPlaywright(libDir),
      inPlace: () => Boolean(browserFolder(libDir)),
      async install() {
        const cli = at('node_modules', 'playwright-core', 'cli.js');
        await run('installing the browser', process.execPath, [cli, 'install', 'chromium-headless-shell'], {
          PLAYWRIGHT_BROWSERS_PATH: at('.browsers'),
        });
        return 'installed';
      },
    },
    ...assets.map((entry) => ({
      id: entry.id,
      label: entry.dest,
      bytes: Number.isSafeInteger(entry.bytes) ? entry.bytes : 0,
      asset: true,
      needs: [],
      version: () => entry.sha256,
      inPlace: () => typeof entry.dest === 'string' && existsSync(at(entry.dest)),
      install: () =>
        fetchPinned(entry, {
          libDir,
          retryPauseMs,
          onRetry: ({ id, reason: why }) => say(`  ${id}: interrupted (${why}); trying again`),
        }),
    })),
  ];
}

// The Python that doctor found, as the venv's base.
async function findPython(env, libDir) {
  const { items } = await doctor(env, { libDir });
  const python = items.find((item) => item.name === 'python');
  if (!python?.ok) throw new Error(`setup needs Python 3.11 or newer (${python?.found ?? 'none found'}): ${python?.fix}`);
  return python.path;
}

// --only names an item (venv, npm, browser, or an id from assets.json) or everything under a folder-like id:
// "whisper" is every id that starts with "whisper/". Items another one needs come along.
function choose(items, only) {
  if (only === undefined) return items;
  const matches = (name, id) => id === name || id.startsWith(`${name}/`);
  for (const name of only) {
    if (!items.some((item) => matches(name, item.id))) {
      const known = [...new Set(items.map((item) => item.id.split('/')[0]))].join(', ');
      throw new Error(`unknown setup item '${name}'; the items are ${known}, and the ids in cli/setup/assets.json`);
    }
  }
  const wanted = new Set(items.filter((item) => only.some((name) => matches(name, item.id))).flatMap((item) => [item.id, ...item.needs]));
  return items.filter((item) => wanted.has(item.id));
}

// ---------------------------------------------------------------- setup

/** 1500000 -> "1.5 MB" */
function formatBytes(n) {
  if (n < 1e3) return `${n} B`;
  const [unit, size] = n < 1e6 ? ['KB', 1e3] : n < 1e9 ? ['MB', 1e6] : ['GB', 1e9];
  const value = n / size;
  return `${value >= 100 ? Math.round(value) : value.toFixed(1)} ${unit}`;
}

const total = (items) => items.reduce((sum, item) => sum + item.bytes, 0);

function describePlan(todo) {
  const files = todo.filter((item) => item.asset);
  const rows = todo.filter((item) => !item.asset).map((item) => [item.id, item.label, `about ${formatBytes(item.bytes)}`]);
  if (files.length > 0) rows.push(['files', `fonts and models, ${files.length} ${files.length === 1 ? 'file' : 'files'}`, formatBytes(total(files))]);
  const width = Math.max(...rows.map(([name]) => name.length));
  const lines = rows.map(([name, label, size]) => `  ${name.padEnd(width)}  ${label}, ${size}`);
  return `Setup will download about ${formatBytes(total(todo))}:\n${lines.join('\n')}`;
}

/**
 * Install what is missing. It lists what it would download and stops there unless `yes` is set. Items go in
 * this order: the Python environment, the npm packages, the browser, then the pinned fonts and models. It
 * stops at the first failure and keeps what it has already installed.
 * @param {object} [options]
 * @param {boolean} [options.yes] go ahead and download
 * @param {string[]} [options.only] item names to install: `venv`, `npm`, `browser`, ids from cli/setup/assets.json, or a folder-like prefix of those ids such as `whisper`
 * @param {string} [options.libDir] the library to install into: the one that is running
 * @param {NodeJS.ProcessEnv} [options.env] where tools are looked for (PATH, SCENEDESK_PYTHON) and what they are given
 * @param {{ write(text: string): unknown }} [options.stdout]
 * @param {number} [options.retryPauseMs] the pause before a download is tried again (see fetchPinned); for tests
 * @returns {Promise<{ installed: string[], skipped: string[] }>} what this run installed, and what was already in place
 */
export async function setup({ yes = false, only, libDir = libRoot(), env = process.env, stdout = process.stdout, retryPauseMs } = {}) {
  const say = (text) => stdout.write(`${text}\n`);
  const items = choose(itemsFor({ libDir, env, assets: readAssets(libDir), say, retryPauseMs }), only);

  const recorded = readInstalled(libDir);
  const todo = items.filter((item) => !(item.inPlace() && recorded.get(item.id) === item.version()));
  const alreadyThere = new Set(items.filter((item) => !todo.includes(item)).map((item) => item.id));
  const order = (ids) => items.map((item) => item.id).filter((id) => ids.has(id));

  if (todo.length === 0) {
    say('Everything is already installed.');
    return { installed: [], skipped: order(alreadyThere) };
  }
  say(describePlan(todo));
  if (!yes) {
    say('Nothing has been downloaded. Run it again with --yes to start.');
    return { installed: [], skipped: order(alreadyThere) };
  }

  const installed = new Set();
  for (const [i, item] of todo.entries()) {
    say(`[${i + 1}/${todo.length}] ${item.id}: ${item.label} (${item.approximate ? 'about ' : ''}${formatBytes(item.bytes)})`);
    try {
      await forgetInstalled(libDir, item.id); // installing may empty what the old record described
      const result = await item.install();
      if (!item.inPlace()) throw new Error(`${item.id} is still missing after it was installed`);
      await recordInstalled(libDir, item.id, item.version());
      (result === 'present' ? alreadyThere : installed).add(item.id);
    } catch (err) {
      throw new Error(`${err.message}\nSetup stopped at ${item.id}. What it finished is kept, so running it again carries on from there.`, { cause: err });
    }
  }
  say(`Setup finished: ${installed.size} installed, ${alreadyThere.size} already in place.`);
  return { installed: order(installed), skipped: order(alreadyThere) };
}

// ---------------------------------------------------------------- the command

class UsageError extends Error {}

/**
 * The command line as options: `--yes` (or `-y`) and `--only <list>`, a comma-separated list that may be
 * repeated.
 * @param {string[]} args
 * @returns {{ yes: boolean, only: string[] | undefined }}
 */
export function parseArgs(args) {
  let yes = false;
  let only;
  let help = false;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--help' || arg === '-h') {
      help = true;
    } else if (arg === '--yes' || arg === '-y') {
      yes = true;
    } else if (arg === '--only' || arg.startsWith('--only=')) {
      const value = arg === '--only' ? args[++i] : arg.slice('--only='.length);
      const names = (value ?? '').split(',').map((name) => name.trim()).filter(Boolean);
      if (names.length === 0) throw new UsageError('--only needs a list of items, such as --only venv,browser');
      only = [...(only ?? []), ...names];
    } else {
      throw new UsageError(`unknown option ${arg}`);
    }
  }
  return { yes, only, help };
}

/**
 * `scenedesk setup [--yes] [--only <item>[,<item>...]]`. Exit code 0 when it has done what was asked (or has
 * listed what it would do), 1 when an install fails, 2 for a bad option.
 * @param {string[]} [args]
 * @param {{ stdout?: { write(text: string): unknown }, stderr?: { write(text: string): unknown } } & Partial<Parameters<typeof setup>[0]>} [options] for tests
 * @returns {Promise<number>}
 */
export async function run(args = [], { stdout = process.stdout, stderr = process.stderr, ...options } = {}) {
  let parsed;
  try {
    parsed = parseArgs(args);
  } catch (err) {
    if (!(err instanceof UsageError)) throw err;
    stderr.write(`scenedesk setup: ${err.message}\n${USAGE}\n`);
    return 2;
  }
  if (parsed.help) {
    stdout.write(`${USAGE}\n`);
    return 0;
  }
  try {
    await setup({ ...options, yes: parsed.yes, only: parsed.only, stdout });
    return 0;
  } catch (err) {
    stderr.write(`scenedesk setup: ${redact(err?.message ?? String(err))}\n`);
    return 1;
  }
}
