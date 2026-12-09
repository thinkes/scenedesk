// The local server a film page is loaded from, by the renderer, the preview and the cover renderer.
//
// It binds to 127.0.0.1 on a free port and serves:
//
//   /                  the film folder
//   /@scenedesk/<top>/   the library's engine/, styles/, techniques/, library/ and fonts/ folders
//   /@lib/<kind>/<id>/ a library item, from the first root that has it: the film's library/, then the
//                      user's library, then the repository's (§6.15)
//   /@profile/cards/   the profile's cards/ folder, and nothing else of the profile
//   /@settings         the film's resolved settings, as JSON
//   POST /@notes       a note from the preview (when an onNote handler is given)
//
// Everything else is a 404. Every reply says Cache-Control: no-store. A path whose real location (after
// symlinks) leaves its root, or that names a hidden file, is a 404, so nothing outside these folders can be
// read. A request that names another host (a web page that has pointed its own name at 127.0.0.1, "DNS
// rebinding") is a 403, and so is a note posted from a page of another origin. Requests the film page makes to
// any other origin are blocked by newFilmPage() (browser.mjs) and listed in `blocked`.
import { createReadStream, existsSync } from 'node:fs';
import { realpath, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, sep } from 'node:path';
import { home, libRoot } from '../../lib/home.mjs';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.srt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.wav': 'audio/wav',
  '.flac': 'audio/flac',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.ogg': 'audio/ogg',
  '.opus': 'audio/ogg',
  '.mp4': 'video/mp4',
};

const LIBRARY_TOPS = new Set(['engine', 'styles', 'techniques', 'library', 'fonts']);
const LIBRARY_KINDS = new Set(['transition', 'camera', 'light', 'atmosphere', 'recipe']);
const MAX_NOTE_BYTES = 64 * 1024;

// The `blocked` list of each running server, by its origin, so that a page opened on that origin can report
// what it was not allowed to fetch.
const blockedByOrigin = new Map();

/**
 * The list that requests blocked from pages of `origin` are added to, or undefined when no server of ours
 * runs there.
 * @param {string} origin
 * @returns {string[] | undefined}
 */
export function blockedFor(origin) {
  return blockedByOrigin.get(origin);
}

class NotFound extends Error {}
class Forbidden extends Error {}

// The decoded segments of a URL path. A segment that is empty, a dot name, hidden, or holds a separator once
// decoded (%2f, %5c) is refused: none of them can name a file we serve.
function segmentsOf(pathname) {
  const parts = pathname.split('/').slice(1);
  if (parts.length > 0 && parts.at(-1) === '') parts.pop(); // a trailing slash names the folder
  return parts.map((raw) => {
    let part;
    try {
      part = decodeURIComponent(raw);
    } catch {
      throw new NotFound();
    }
    if (part === '' || part.startsWith('.') || /[\\/\0]/.test(part)) throw new NotFound();
    return part;
  });
}

// The file that `segments` names under `root`, after symlinks, if it stays under the root. A folder gives its
// index.html. Anything else is NotFound.
async function fileUnder(root, segments) {
  let rootReal;
  try {
    rootReal = await realpath(root);
  } catch {
    throw new NotFound();
  }
  let real;
  try {
    real = await realpath(join(rootReal, ...segments));
  } catch {
    throw new NotFound();
  }
  if (real !== rootReal && !real.startsWith(rootReal + sep)) throw new NotFound();
  let info = await stat(real).catch(() => null);
  if (info?.isDirectory()) {
    real = join(real, 'index.html');
    info = await stat(real).catch(() => null);
  }
  if (!info?.isFile()) throw new NotFound();
  return { file: real, size: info.size };
}

function send(res, status, body = '', type = 'text/plain; charset=utf-8', extra = {}) {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store', ...extra });
  res.end(body);
}

// A file, with byte ranges, so that the preview's <audio> can seek.
function sendFile(req, res, { file, size }) {
  const type = MIME[extname(file).toLowerCase()] ?? 'application/octet-stream';
  const headers = { 'Content-Type': type, 'Cache-Control': 'no-store', 'Accept-Ranges': 'bytes' };
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
  let start = 0;
  let end = size - 1;
  let status = 200;
  if (range && (range[1] !== '' || range[2] !== '')) {
    if (range[1] === '') {
      start = Math.max(0, size - Number(range[2]));
    } else {
      start = Number(range[1]);
      if (range[2] !== '') end = Math.min(end, Number(range[2]));
    }
    if (start > end || start >= size) {
      res.writeHead(416, { 'Content-Range': `bytes */${size}`, 'Cache-Control': 'no-store' });
      res.end();
      return;
    }
    status = 206;
    headers['Content-Range'] = `bytes ${start}-${end}/${size}`;
  }
  headers['Content-Length'] = String(size === 0 ? 0 : end - start + 1);
  res.writeHead(status, headers);
  if (req.method === 'HEAD' || size === 0) {
    res.end();
    return;
  }
  const stream = createReadStream(file, { start, end });
  stream.on('error', () => res.destroy());
  stream.pipe(res);
}

function readBody(req, limit) {
  return new Promise((resolveBody, reject) => {
    const chunks = [];
    let length = 0;
    req.on('data', (chunk) => {
      length += chunk.length;
      if (length > limit) {
        reject(new Error('too large'));
        req.destroy();
      } else chunks.push(chunk);
    });
    req.on('end', () => resolveBody(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

/**
 * Start the server for one film.
 * @param {object} options
 * @param {string} options.filmDir the film folder, served at /
 * @param {string} [options.libDir] the library whose engine, styles, techniques, library and fonts are served
 * @param {string} [options.profileDir] the film's profile folder; only its cards/ are served
 * @param {string} [options.userLibraryDir] the user's library (default <user data>/library)
 * @param {(note: object) => Promise<object>} [options.onNote] handles POST /@notes; it throws an Error with
 *   `status: 400` for a note that will not do
 * @param {() => object | Promise<object>} [options.settings] what GET /@settings answers
 * @returns {Promise<{ url: string, origin: string, blocked: string[], close: () => Promise<void> }>}
 */
export async function startServer({
  filmDir,
  libDir = libRoot(),
  profileDir,
  userLibraryDir = join(home().root, 'library'),
  userStylesDir = home().styles,
  onNote,
  settings,
} = {}) {
  const blocked = [];
  const libraryRoots = () => [join(filmDir, 'library'), userLibraryDir, join(libDir, 'library')];

  // The names this server answers to; any other Host header is refused before anything else is looked at.
  let hosts = new Set();
  let origins = new Set();

  async function route(req, res) {
    if (!hosts.has(String(req.headers.host ?? '').toLowerCase())) throw new Forbidden();
    const url = new URL(req.url, 'http://127.0.0.1');
    const { pathname } = url;

    if (pathname === '/@notes' && req.method === 'POST' && onNote) {
      // a browser names the page a POST comes from: only the preview's own page may leave a note
      if (req.headers.origin !== undefined && !origins.has(String(req.headers.origin).toLowerCase())) throw new Forbidden();
      let note;
      try {
        note = JSON.parse((await readBody(req, MAX_NOTE_BYTES)).toString('utf8'));
      } catch {
        send(res, 400, JSON.stringify({ error: 'the note must be JSON of at most 64 KB' }), MIME['.json']);
        return;
      }
      try {
        const saved = await onNote(note);
        send(res, 201, JSON.stringify(saved), MIME['.json']);
      } catch (err) {
        send(res, err.status ?? 500, JSON.stringify({ error: err.message }), MIME['.json']);
      }
      return;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') throw new NotFound();

    if (pathname === '/@settings') {
      const body = settings ? await settings(url.searchParams) : {};
      send(res, 200, req.method === 'HEAD' ? '' : JSON.stringify(body), MIME['.json']);
      return;
    }

    const segments = segmentsOf(pathname);
    const [first, ...rest] = segments;
    if (first === '@scenedesk') {
      const [top, ...inside] = rest;
      if (!LIBRARY_TOPS.has(top)) throw new NotFound();
      if (top === 'styles' && inside.length > 0) {
        const [slug, ...restStyle] = inside;
        const userStyleRoot = join(userStylesDir, slug);
        if (existsSync(join(userStyleRoot, 'style.json'))) {
          sendFile(req, res, await fileUnder(userStyleRoot, restStyle));
          return;
        }
      }
      sendFile(req, res, await fileUnder(join(libDir, top), inside));
      return;
    }
    if (first === '@lib') {
      const [kind, id, ...inside] = rest;
      if (!LIBRARY_KINDS.has(kind) || id === undefined) throw new NotFound();
      for (const root of libraryRoots()) {
        if (!existsSync(join(root, kind, id))) continue;
        sendFile(req, res, await fileUnder(join(root, kind, id), inside));
        return;
      }
      throw new NotFound();
    }
    if (first === '@profile') {
      const [cards, ...inside] = rest;
      if (!profileDir || cards !== 'cards') throw new NotFound();
      sendFile(req, res, await fileUnder(join(profileDir, 'cards'), inside));
      return;
    }
    if (first?.startsWith('@')) throw new NotFound();
    sendFile(req, res, await fileUnder(filmDir, segments));
  }

  const server = createServer((req, res) => {
    route(req, res).catch((err) => {
      if (res.headersSent) {
        res.destroy();
        return;
      }
      if (err instanceof NotFound) send(res, 404, 'not found');
      else if (err instanceof Forbidden) send(res, 403, 'forbidden');
      else send(res, 500, 'server error');
    });
  });
  await new Promise((resolveListen, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolveListen);
  });
  const { port } = server.address();
  const origin = `http://127.0.0.1:${port}`;
  hosts = new Set([`127.0.0.1:${port}`, `localhost:${port}`]);
  origins = new Set([...hosts].map((host) => `http://${host}`));
  blockedByOrigin.set(origin, blocked);
  let closed = false;
  return {
    url: origin,
    origin,
    blocked,
    close: () => {
      if (closed) return Promise.resolve();
      closed = true;
      blockedByOrigin.delete(origin);
      return new Promise((resolveClose) => {
        server.close(() => resolveClose());
        server.closeAllConnections();
      });
    },
  };
}
