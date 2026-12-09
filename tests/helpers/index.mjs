// Helpers shared by every test file.
//
// Importing this module points SCENEDESK_HOME at a fresh temporary folder, so a test that forgets to call
// tmpHome() still cannot touch the real ~/.scenedesk. Every folder made here is removed when the process exits.
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { home } from '../../lib/home.mjs';

const REPO = resolve(import.meta.dirname, '../..');
const made = [];

process.on('exit', () => {
  for (const dir of made) rmSync(dir, { recursive: true, force: true });
});

function fresh(label) {
  const dir = mkdtempSync(join(tmpdir(), `scenedesk-${label}-`));
  made.push(dir);
  return dir;
}

/**
 * Point SCENEDESK_HOME at a new empty folder and return home(). `name` is the folder's own name, so a test can
 * give the whole user-data root CJK characters or spaces.
 * @param {string} [name]
 */
export function tmpHome(name = 'home') {
  const dir = join(fresh('home'), name);
  mkdirSync(dir, { recursive: true });
  process.env.SCENEDESK_HOME = dir;
  return home();
}

/**
 * A new empty folder called `name` (CJK characters and spaces are fine). Returns its path.
 * @param {string} [name]
 */
export function tmpDir(name = 'dir') {
  const dir = join(fresh('dir'), name);
  mkdirSync(dir, { recursive: true });
  return dir;
}

/** Read a UTF-8 file; the arguments are joined into one path. */
export function read(...parts) {
  return readFileSync(join(...parts), 'utf8');
}

/** Read a UTF-8 JSON file; the arguments are joined into one path. */
export function readJson(...parts) {
  return JSON.parse(read(...parts));
}

/**
 * Copy the folder `from` to `to`, creating folders as needed. A relative `from` is taken from the root of the
 * repository, so a test does not depend on the folder it was started in.
 * @param {string} from
 * @param {string} to
 */
export function copyDir(from, to) {
  // folder by folder, not a recursive cpSync: on Windows that copies nothing into a path outside ASCII (a profile
  // named in Chinese; nodejs/node#61878)
  const source = resolve(REPO, from);
  mkdirSync(to, { recursive: true });
  for (const entry of readdirSync(source, { withFileTypes: true })) {
    if (entry.isDirectory()) copyDir(join(source, entry.name), join(to, entry.name));
    else copyFileSync(join(source, entry.name), join(to, entry.name));
  }
}

/** Write `text` to `rel` inside `dir`, creating folders as needed. Returns the file's path. */
export function write(dir, rel, text) {
  const file = join(dir, rel);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
  return file;
}

/** Write `value` as JSON to `file`, creating folders as needed. Returns the file's path. */
export function writeJson(file, value) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
  return file;
}

const savedEnv = new WeakMap();

/**
 * Set (or, with undefined, delete) environment variables for one test. The original values come back when
 * the test ends, however it ends.
 * @param {import('node:test').TestContext} t
 * @param {Record<string, string | undefined>} vars
 */
export function setEnv(t, vars) {
  let saved = savedEnv.get(t);
  if (!saved) {
    saved = new Map();
    savedEnv.set(t, saved);
    t.after(() => {
      for (const [name, value] of saved) {
        if (value === undefined) delete process.env[name];
        else process.env[name] = value;
      }
    });
  }
  for (const [name, value] of Object.entries(vars)) {
    if (!saved.has(name)) saved.set(name, process.env[name]);
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
}

/**
 * A local HTTP server for tests, so nothing touches the network. `routes` maps a path (or a full URL path
 * with its query) to a reply: a string or Buffer (status 200), `{ status, headers, body }`, or a function
 * that gets the recorded call and returns either. Unknown paths answer 404.
 * @param {Record<string, unknown>} [routes]
 * @returns {Promise<{ url: string, calls: { method: string, url: string, path: string, headers: object, body: Buffer }[], close: () => Promise<void> }>}
 */
export async function fakeServer(routes = {}) {
  const calls = [];
  const server = createServer((req, res) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', async () => {
      const path = new URL(req.url, 'http://127.0.0.1').pathname;
      const call = { method: req.method, url: req.url, path, headers: req.headers, body: Buffer.concat(chunks) };
      calls.push(call);
      let reply = routes[req.url] ?? routes[path];
      if (typeof reply === 'function') reply = await reply(call);
      if (reply === undefined) reply = { status: 404, body: 'not found' };
      else if (typeof reply === 'string' || Buffer.isBuffer(reply)) reply = { body: reply };
      res.writeHead(reply.status ?? 200, reply.headers ?? {});
      res.end(reply.body ?? '');
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return {
    url: `http://127.0.0.1:${server.address().port}`,
    calls,
    close: () =>
      new Promise((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections();
      }),
  };
}

// The safety net described at the top of this file.
tmpHome();
