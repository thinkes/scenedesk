import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { doctor } from '../cli/commands/doctor.mjs';
import { fetchPinned, parseArgs, run, setup } from '../cli/commands/setup.mjs';
import { sha256 } from '../lib/hash.mjs';
import { forgetInstalled, readInstalled, recordInstalled } from '../lib/installed.mjs';
import { fakeServer, read, tmpDir, tmpHome, write, writeJson } from './helpers/index.mjs';

const REPO = fileURLToPath(new URL('..', import.meta.url));
const CLI = join(REPO, 'cli/scenedesk.mjs');

/** A fakeServer that closes when the test ends. */
async function serve(t, routes) {
  const server = await fakeServer(routes);
  t.after(() => server.close());
  return server;
}

/** Somewhere to write what setup says, so a test prints nothing. */
function sink() {
  let text = '';
  return { write: (chunk) => ((text += chunk), true), get text() { return text; } };
}

/** A pinned file served by `server` at `/<name>`. */
const entryFor = (server, name, body, extra = {}) => ({
  id: name,
  url: `${server.url}/${name}`,
  sha256: sha256(body),
  dest: `x/${name}`,
  ...extra,
});

// ---------------------------------------------------------------- fetchPinned

test('fetchPinned rejects a wrong hash and leaves no file', async (t) => {
  const libDir = tmpDir('lib 目录');
  const s = await serve(t, { '/f': 'abc' });
  await assert.rejects(fetchPinned({ id: 'f', url: `${s.url}/f`, sha256: '00'.repeat(32), dest: 'x/f' }, { libDir }), /sha256/);
  assert.equal(existsSync(join(libDir, 'x/f')), false);
  assert.equal(existsSync(join(libDir, 'x/f.part')), false, 'the half-written file goes too');
});

test('fetchPinned installs once, then reports present', async (t) => {
  const libDir = tmpDir('lib 目录');
  const s = await serve(t, { '/f': 'abc' });
  const e = { id: 'f', url: `${s.url}/f`, sha256: sha256('abc'), dest: 'x/f' };
  assert.equal(await fetchPinned(e, { libDir }), 'installed');
  assert.equal(await fetchPinned(e, { libDir }), 'present');
  assert.equal(s.calls.length, 1);
  assert.equal(read(libDir, 'x/f'), 'abc');
  assert.deepEqual(readdirSync(join(libDir, 'x')), ['f'], 'nothing else is left beside it');
});

test('fetchPinned replaces a file that is not the pinned one', async (t) => {
  const libDir = tmpDir('lib 目录');
  const s = await serve(t, { '/f': 'new bytes' });
  write(libDir, 'x/f', 'older bytes');
  assert.equal(await fetchPinned(entryFor(s, 'f', 'new bytes', { dest: 'x/f' }), { libDir }), 'installed');
  assert.equal(read(libDir, 'x/f'), 'new bytes');
});

test('fetchPinned starts over when an interrupted run left a .part file', async (t) => {
  const libDir = tmpDir('lib 目录');
  const s = await serve(t, { '/f': 'abc' });
  write(libDir, 'x/f.part', 'the start of some earlier attempt, and then a longer tail of junk');
  assert.equal(await fetchPinned({ id: 'f', url: `${s.url}/f`, sha256: sha256('abc'), dest: 'x/f' }, { libDir }), 'installed');
  assert.equal(read(libDir, 'x/f'), 'abc');
  assert.deepEqual(readdirSync(join(libDir, 'x')), ['f']);
});

test('fetchPinned follows redirects, as GitHub and Hugging Face downloads need', async (t) => {
  const libDir = tmpDir('lib 目录');
  const s = await serve(t, { '/old': { status: 302, headers: { location: '/new' } }, '/new': 'abc' });
  const e = { id: 'f', url: `${s.url}/old`, sha256: sha256('abc'), dest: 'x/f' };
  assert.equal(await fetchPinned(e, { libDir }), 'installed');
  assert.deepEqual(s.calls.map((c) => c.path), ['/old', '/new']);
});

test('fetchPinned fails on an HTTP error, says which file, and leaves nothing', async (t) => {
  const libDir = tmpDir('lib 目录');
  const s = await serve(t, {});
  await assert.rejects(fetchPinned(entryFor(s, 'missing', 'abc'), { libDir }), /missing.*404|404.*missing/);
  assert.deepEqual(readdirSync(libDir), [], 'not even an empty folder');
});

test('fetchPinned stops at the pinned size instead of filling the disk', async (t) => {
  const libDir = tmpDir('lib 目录');
  const body = 'x'.repeat(5000);
  const s = await serve(t, { '/big': body });
  await assert.rejects(fetchPinned(entryFor(s, 'big', body, { bytes: 100 }), { libDir }), /larger than the pinned 100 bytes/);
  assert.equal(existsSync(join(libDir, 'x/big')), false);
  assert.equal(existsSync(join(libDir, 'x/big.part')), false);
});

// A server that can send the rest of a file from a byte offset, as the sites that host our downloads can, and
// that can be told to cut a connection after part of what it was asked for. `cuts` lists, for each request in
// turn, what fraction of the answer to send before the cut; once it is used up, requests are answered whole.
async function rangeServer(t, body, { cuts = [], honourRange = true } = {}) {
  const state = { requests: [], cuts: [...cuts] };
  const server = createServer((req, res) => {
    const range = /^bytes=(\d+)-$/.exec(req.headers.range ?? '');
    const start = honourRange && range ? Number(range[1]) : 0;
    state.requests.push({ range: req.headers.range, start, encoding: req.headers['accept-encoding'] });
    if (start >= body.length) {
      res.writeHead(416, { 'content-range': `bytes */${body.length}` });
      return res.end();
    }
    const rest = body.subarray(start);
    res.writeHead(start > 0 ? 206 : 200, {
      'content-length': String(rest.length),
      ...(start > 0 ? { 'content-range': `bytes ${start}-${body.length - 1}/${body.length}` } : {}),
    });
    const cut = state.cuts.shift();
    if (cut === undefined) return res.end(rest);
    res.write(rest.subarray(0, Math.floor(rest.length * cut)));
    return void setTimeout(() => res.destroy(), 20);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  state.url = `http://127.0.0.1:${server.address().port}/f`;
  return state;
}

const BODY = Buffer.from('0123456789'.repeat(300));
const bodyEntry = (s, extra = {}) => ({ id: 'f', url: s.url, sha256: sha256(BODY), dest: 'x/f', ...extra });
const NO_WAIT = { retryPauseMs: 0 };

test('a dropped connection is tried again, and the download picks up where it stopped', async (t) => {
  const libDir = tmpDir('lib 目录');
  const s = await rangeServer(t, BODY, { cuts: [0.3, 0.3] });
  const retries = [];
  const result = await fetchPinned(bodyEntry(s, { bytes: BODY.length }), { libDir, ...NO_WAIT, onRetry: (info) => retries.push(info) });
  assert.equal(result, 'installed');
  assert.deepEqual(readFileSync(join(libDir, 'x/f')), BODY);
  assert.equal(s.requests.length, 3);
  assert.equal(s.requests[0].range, undefined, 'the first try asks for the whole file');
  assert.ok(s.requests[1].start > 0 && s.requests[2].start > s.requests[1].start, 'each later try asks only for the rest');
  // fetch itself adds an `identity` when it sends a Range, so the header may say it twice
  assert.ok(s.requests.every((r) => r.encoding.split(/,\s*/).every((token) => token === 'identity')), 'bytes on the wire are bytes of the file');
  assert.equal(retries.length, 2);
  assert.match(retries[0].reason, /\w/);
  assert.equal(retries[0].id, 'f');
  assert.deepEqual(readdirSync(join(libDir, 'x')), ['f']);
});

test('when the tries run out the part is kept, and the next call resumes from it', async (t) => {
  const libDir = tmpDir('lib 目录');
  // the first try gets 30% before the cut, the next two get nothing: three tries, two of them without progress
  const s = await rangeServer(t, BODY, { cuts: [0.3, 0, 0] });
  await assert.rejects(fetchPinned(bodyEntry(s), { libDir, retries: 1, ...NO_WAIT }), /interrupted.*the next run resumes/s);
  assert.equal(existsSync(join(libDir, 'x/f')), false);
  const kept = readFileSync(join(libDir, 'x/f.part'));
  assert.ok(kept.length > 0 && kept.length < BODY.length);
  assert.deepEqual(kept, BODY.subarray(0, kept.length), 'what arrived is the start of the file');

  assert.equal(await fetchPinned(bodyEntry(s), { libDir, ...NO_WAIT }), 'installed');
  assert.equal(s.requests.length, 4);
  assert.equal(s.requests[3].start, kept.length, 'it asked for exactly the rest');
  assert.deepEqual(readFileSync(join(libDir, 'x/f')), BODY);
  assert.deepEqual(readdirSync(join(libDir, 'x')), ['f']);
});

test('a download that keeps getting somewhere is not given up on, however often it is cut', async (t) => {
  const libDir = tmpDir('lib 目录');
  const s = await rangeServer(t, BODY, { cuts: Array(12).fill(0.5) });
  assert.equal(await fetchPinned(bodyEntry(s), { libDir, retries: 2, ...NO_WAIT }), 'installed');
  assert.equal(s.requests.length, 13);
  assert.deepEqual(readFileSync(join(libDir, 'x/f')), BODY);
});

test('a server that ignores Range sends the whole file, and the part is replaced, not added to', async (t) => {
  const libDir = tmpDir('lib 目录');
  const s = await rangeServer(t, BODY, { honourRange: false });
  write(libDir, 'x/f.part', BODY.subarray(0, 100).toString());
  assert.equal(await fetchPinned(bodyEntry(s), { libDir, ...NO_WAIT }), 'installed');
  assert.deepEqual(readFileSync(join(libDir, 'x/f')), BODY);
  assert.equal(s.requests.length, 1);
});

test('a server that ignores Range and cuts at the same place every time is given up on', async (t) => {
  const libDir = tmpDir('lib 目录');
  // each answer is the whole file, cut half way: the same first half again and again, so no try after the first brings anything new
  const s = await rangeServer(t, BODY, { honourRange: false, cuts: Array(10).fill(0.5) });
  const notices = [];
  await assert.rejects(fetchPinned(bodyEntry(s), { libDir, retries: 2, ...NO_WAIT, onRetry: (info) => notices.push(info) }), /interrupted/);
  assert.equal(s.requests.length, 4, 'the first try got somewhere, then three in a row got nothing');
  assert.equal(notices.length, 3);
  assert.equal(existsSync(join(libDir, 'x/f')), false);

  // but when each try does get further, the same server is not given up on
  const further = await rangeServer(t, BODY, { honourRange: false, cuts: [0.2, 0.4, 0.6, 0.8] });
  assert.equal(await fetchPinned(bodyEntry(further), { libDir, retries: 1, ...NO_WAIT }), 'installed');
  assert.equal(further.requests.length, 5);
  assert.deepEqual(readFileSync(join(libDir, 'x/f')), BODY);
});

test('a leftover .part that is not the start of this file is thrown away, and the file is fetched whole', async (t) => {
  const libDir = tmpDir('lib 目录');
  const s = await rangeServer(t, BODY);
  write(libDir, 'x/f.part', 'junk that is not the start of anything');
  assert.equal(await fetchPinned(bodyEntry(s), { libDir, ...NO_WAIT }), 'installed');
  assert.deepEqual(readFileSync(join(libDir, 'x/f')), BODY);
  assert.deepEqual(s.requests.map((r) => r.range), ['bytes=38-', undefined], 'it tried the rest, then the whole');
});

test('a leftover .part longer than the file is thrown away', async (t) => {
  const libDir = tmpDir('lib 目录');
  const s = await rangeServer(t, BODY);
  write(libDir, 'x/f.part', 'x'.repeat(BODY.length + 50));
  assert.equal(await fetchPinned(bodyEntry(s, { bytes: BODY.length }), { libDir, ...NO_WAIT }), 'installed');
  assert.deepEqual(readFileSync(join(libDir, 'x/f')), BODY);
  assert.deepEqual(s.requests.map((r) => r.range), [undefined], 'no resume was attempted');

  write(libDir, 'x/f.part', 'x'.repeat(BODY.length + 50));
  rmSync(join(libDir, 'x/f'));
  assert.equal(await fetchPinned(bodyEntry(s), { libDir, ...NO_WAIT }), 'installed', 'also when the size is not pinned: the server says 416');
  assert.deepEqual(readFileSync(join(libDir, 'x/f')), BODY);
});

test('a .part that already holds the whole file is only checked', async (t) => {
  const libDir = tmpDir('lib 目录');
  const s = await rangeServer(t, BODY);
  write(libDir, 'x/f.part', BODY.toString());
  assert.equal(await fetchPinned(bodyEntry(s, { bytes: BODY.length }), { libDir, ...NO_WAIT }), 'installed');
  assert.equal(s.requests.length, 0, 'nothing was asked of the server');
  assert.deepEqual(readFileSync(join(libDir, 'x/f')), BODY);
});

test('a file that cannot be written is not tried again', { skip: process.getuid?.() === 0 && 'root can write anywhere' }, async (t) => {
  const libDir = tmpDir('lib 目录');
  const s = await rangeServer(t, BODY);
  const folder = join(libDir, 'x');
  mkdirSync(folder);
  chmodSync(folder, 0o500);
  t.after(() => chmodSync(folder, 0o700));
  await assert.rejects(fetchPinned(bodyEntry(s), { libDir, ...NO_WAIT }), /EACCES/);
  assert.equal(s.requests.length, 1, 'trying again would not help');
  assert.deepEqual(readdirSync(folder), []);
});

test('a server error is tried again, but a missing file is not', async (t) => {
  const libDir = tmpDir('lib 目录');
  let busy = 2;
  const s = await serve(t, { '/flaky': () => (busy-- > 0 ? { status: 503, body: 'busy' } : 'abc') });
  const entry = { id: 'flaky', url: `${s.url}/flaky`, sha256: sha256('abc'), dest: 'x/flaky' };
  assert.equal(await fetchPinned(entry, { libDir, ...NO_WAIT }), 'installed');
  assert.equal(s.calls.length, 3);

  s.calls.length = 0;
  await assert.rejects(fetchPinned({ ...entry, id: 'gone', url: `${s.url}/gone`, dest: 'x/gone' }, { libDir, ...NO_WAIT }), /gone.*404/);
  assert.equal(s.calls.length, 1, 'not tried again');

  s.calls.length = 0;
  busy = 99;
  await assert.rejects(fetchPinned({ ...entry, dest: 'x/never' }, { libDir, retries: 2, ...NO_WAIT }), /503/);
  assert.equal(s.calls.length, 3, 'the first try and two more');
});

test('fetchPinned writes inside the library and nowhere else', async (t) => {
  const libDir = tmpDir('lib 目录');
  const elsewhere = tmpDir('elsewhere');
  const s = await serve(t, { '/f': 'abc' });
  for (const dest of ['../escape', 'x/../../escape', join(elsewhere, 'escape'), '']) {
    await assert.rejects(fetchPinned({ id: 'f', url: `${s.url}/f`, sha256: sha256('abc'), dest }, { libDir }), /dest/, JSON.stringify(dest));
  }
  assert.equal(s.calls.length, 0, 'nothing was even requested');
  assert.deepEqual(readdirSync(elsewhere), []);
});

test('fetchPinned refuses an entry that is not pinned by a SHA-256', async (t) => {
  const libDir = tmpDir('lib 目录');
  const s = await serve(t, { '/f': 'abc' });
  for (const hash of [undefined, '', 'abc', sha256('abc').toUpperCase(), `${sha256('abc')}0`]) {
    await assert.rejects(fetchPinned({ id: 'f', url: `${s.url}/f`, sha256: hash, dest: 'x/f' }, { libDir }), /sha256/, String(hash));
  }
  assert.equal(s.calls.length, 0);
});

// ---------------------------------------------------------------- the record of what is installed

test('the record keeps what it holds, changes in one piece, and a damaged file reads as empty', async () => {
  const lib = tmpDir('lib 目录');
  assert.deepEqual([...readInstalled(lib)], []);
  await recordInstalled(lib, 'a', '1');
  await recordInstalled(lib, 'b', '2');
  await recordInstalled(lib, 'a', '3');
  assert.deepEqual([...readInstalled(lib)], [['a', '3'], ['b', '2']]);
  assert.deepEqual(readdirSync(lib), ['.setup.json'], 'no temporary file is left');
  assert.deepEqual(JSON.parse(read(lib, '.setup.json')), { installed: { a: '3', b: '2' } });

  write(lib, '.setup.json', '{ not json');
  assert.deepEqual([...readInstalled(lib)], []);
  write(lib, '.setup.json', JSON.stringify({ installed: [1, 2] }));
  assert.deepEqual([...readInstalled(lib)], []);
  write(lib, '.setup.json', JSON.stringify({ installed: { a: 1, b: 'x' } }));
  assert.deepEqual([...readInstalled(lib)], [['b', 'x']], 'only a text version counts');

  await recordInstalled(lib, 'c', '4');
  assert.deepEqual([...readInstalled(lib)], [['b', 'x'], ['c', '4']]);
  await recordInstalled(lib, '__proto__', '5');
  assert.equal(readInstalled(lib).get('__proto__'), '5');
});

test('an id can be taken out of the record, and taking out one that is not there writes nothing', async () => {
  const lib = tmpDir('lib 目录');
  await forgetInstalled(lib, 'a');
  assert.deepEqual(readdirSync(lib), [], 'no record is made for nothing');

  await recordInstalled(lib, 'a', '1');
  await recordInstalled(lib, 'b', '2');
  await recordInstalled(lib, '__proto__', '3');
  await forgetInstalled(lib, 'a');
  assert.deepEqual([...readInstalled(lib)], [['b', '2'], ['__proto__', '3']]);
  assert.deepEqual(JSON.parse(read(lib, '.setup.json')), { installed: { b: '2', ['__proto__']: '3' } });
  assert.deepEqual(readdirSync(lib), ['.setup.json'], 'no temporary file is left');

  const before = read(lib, '.setup.json');
  await forgetInstalled(lib, 'not there');
  assert.equal(read(lib, '.setup.json'), before, 'the file is as it was');

  await forgetInstalled(lib, 'b');
  await forgetInstalled(lib, '__proto__');
  assert.deepEqual([...readInstalled(lib)], []);

  write(lib, '.setup.json', '{ not json');
  await forgetInstalled(lib, 'a');
  assert.equal(read(lib, '.setup.json'), '{ not json', 'a damaged record is left for setup to replace');
});

// ---------------------------------------------------------------- what is pinned

const loadAssets = () => JSON.parse(readFileSync(join(REPO, 'cli/setup/assets.json'), 'utf8'));

// Every download is named by something that never changes: a commit, or a release tag.
const FIXED_URL = [
  /^https:\/\/raw\.githubusercontent\.com\/[\w.-]+\/[\w.-]+\/[0-9a-f]{40}\//,
  /^https:\/\/huggingface\.co\/[\w.-]+\/[\w.-]+\/resolve\/[0-9a-f]{40}\//,
  /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/releases\/download\/v\d[\w.-]*\//,
  /^https:\/\/www\.modelscope\.cn\/models\/[\w.-]+\/[\w.-]+\/resolve\/v\d[\w.-]*\//,
];

test('every download in assets.json is pinned: a fixed address, a SHA-256, a size and a licence', () => {
  const ASSETS = loadAssets();
  assert.ok(Array.isArray(ASSETS) && ASSETS.length > 0);
  for (const entry of ASSETS) {
    assert.deepEqual(Object.keys(entry), ['id', 'url', 'sha256', 'dest', 'bytes', 'licence'], entry.id);
    assert.match(entry.id, /^[a-z0-9][a-z0-9._-]*(\/[a-z0-9][a-z0-9._-]*)*$/, entry.id);
    assert.ok(FIXED_URL.some((pattern) => pattern.test(entry.url)), `${entry.id}: ${entry.url} is not tied to a commit or a release`);
    assert.match(entry.sha256, /^[0-9a-f]{64}$/, entry.id);
    assert.ok(Number.isSafeInteger(entry.bytes) && entry.bytes > 0, entry.id);
    assert.ok(['OFL-1.1', 'MIT', 'Apache-2.0'].includes(entry.licence), `${entry.id}: ${entry.licence}`);
    assert.match(entry.dest, /^(fonts|models)\/[^/]+(\/[^/]+)*$/, entry.id);
    assert.ok(!entry.dest.split('/').some((part) => part === '..' || part === '.'), entry.id);
  }
  for (const key of ['id', 'dest']) {
    assert.equal(new Set(ASSETS.map((entry) => entry[key])).size, ASSETS.length, `${key} is unique`);
  }
});

test('assets.json lists the fonts, the speech models and the OCR models the plan names', () => {
  const ASSETS = loadAssets();
  const dest = (id) => ASSETS.find((entry) => entry.id === id)?.dest;
  assert.deepEqual(
    ASSETS.filter((entry) => entry.id.startsWith('fonts/')).map((entry) => entry.id).sort(),
    ['fonts/barlow-semi-condensed-medium', 'fonts/caveat', 'fonts/courier-prime-regular', 'fonts/eb-garamond-italic', 'fonts/eb-garamond-regular', 'fonts/lxgw-wenkai-regular', 'fonts/ma-shan-zheng-regular', 'fonts/patrick-hand-regular'],
  );
  for (const id of ['eb-garamond-regular', 'eb-garamond-italic', 'lxgw-wenkai-regular', 'ma-shan-zheng-regular', 'caveat', 'courier-prime-regular', 'barlow-semi-condensed-medium', 'patrick-hand-regular']) {
    assert.match(dest(`fonts/${id}`), /^fonts\/[^/]+\.ttf$/, id);
  }
  for (const size of ['small', 'medium']) {
    for (const file of ['config.json', 'model.bin', 'tokenizer.json', 'vocabulary.txt']) {
      assert.equal(dest(`whisper/${size}/${file}`), `models/whisper/${size}/${file}`);
    }
  }
  assert.deepEqual(
    ASSETS.filter((entry) => entry.dest.startsWith('models/ocr/')).map((entry) => entry.id).sort(),
    ['ocr/cls', 'ocr/det', 'ocr/rec'],
  );
  for (const entry of ASSETS.filter((e) => e.id.startsWith('ocr/'))) assert.match(entry.dest, /\.onnx$/, entry.id);
  // the licence each family is under
  const licences = (prefix) => [...new Set(ASSETS.filter((e) => e.id.startsWith(prefix)).map((e) => e.licence))];
  assert.deepEqual([licences('fonts/'), licences('whisper/'), licences('ocr/')], [['OFL-1.1'], ['MIT'], ['Apache-2.0']]);
});

// requirements.lock is one "name==version ; marker" per package, then a "--hash=sha256:..." for each of its
// files, the lines joined with a trailing backslash. This puts each package back on one line.
function lockEntries(text) {
  const joined = text.replace(/^\s*#.*$/gm, '').replace(/\\\n/g, ' ');
  return joined
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => ({ line, name: /^([A-Za-z0-9._-]+)==([^\s;]+)/.exec(line)?.slice(1), hashes: [...line.matchAll(/--hash=sha256:([0-9a-f]{64})/g)] }));
}

test('requirements.lock pins every package to one version and to hashes', () => {
  const entries = lockEntries(readFileSync(join(REPO, 'requirements.lock'), 'utf8'));
  assert.ok(entries.length > 20, 'the direct packages and what they need');
  for (const { line, name, hashes } of entries) {
    assert.ok(name, `not a name==version pin: ${line.slice(0, 80)}`);
    assert.ok(hashes.length > 0, `${name?.[0]} has no hash`);
  }
  const pinned = new Map(entries.map((e) => [e.name[0].toLowerCase().replace(/[-_.]+/g, '-'), e.name[1]]));
  assert.equal(pinned.get('faster-whisper'), '1.2.1');
  assert.equal(pinned.get('rapidocr'), '3.10.0');
  for (const direct of ['onnxruntime', 'numpy', 'pillow', 'fonttools']) assert.match(pinned.get(direct) ?? '', /^\d+\.\d+(\.\d+)*$/, direct);
});

test('requirements.in names the direct packages and every one is pinned exactly', () => {
  const lines = readFileSync(join(REPO, 'requirements.in'), 'utf8').split('\n').filter((l) => l.trim() && !l.trim().startsWith('#'));
  const names = lines.map((l) => /^([A-Za-z0-9._-]+)==\d[\w.]*$/.exec(l.trim())?.[1]);
  assert.ok(names.every(Boolean), `not an exact pin: ${lines.filter((_, i) => !names[i]).join(', ')}`);
  for (const direct of ['faster-whisper', 'rapidocr', 'onnxruntime', 'numpy', 'Pillow', 'fonttools']) assert.ok(names.includes(direct), direct);
});

test('playwright-core is pinned exactly in package.json and package-lock.json, and `npm run setup` exists', () => {
  const pkg = JSON.parse(readFileSync(join(REPO, 'package.json'), 'utf8'));
  const lock = JSON.parse(readFileSync(join(REPO, 'package-lock.json'), 'utf8'));
  assert.match(pkg.dependencies['playwright-core'], /^\d+\.\d+\.\d+$/, 'no ^ or ~');
  assert.equal(lock.packages['node_modules/playwright-core'].version, pkg.dependencies['playwright-core']);
  assert.match(lock.packages['node_modules/playwright-core'].integrity, /^sha512-/);
  assert.equal(pkg.scripts.setup, 'node cli/scenedesk.mjs setup');
});

test('the library folders are ignored at the root of the checkout only', () => {
  const lines = read(REPO, '.gitignore').split('\n');
  for (const entry of ['/node_modules/', '/.venv/', '/.browsers/', '/fonts/', '/models/', '/.setup.json', '.DS_Store']) {
    assert.ok(lines.includes(entry), entry);
  }
  for (const loose of ['fonts/', 'models/', '.venv/', '.browsers/', 'node_modules/']) {
    assert.ok(!lines.includes(loose), `${loose} would also hide a film's own folder of that name`);
  }
});

// ---------------------------------------------------------------- setup, with fake tools

// The fakes are Node scripts. Each writes what it was called with to $FAKE_LOG and makes the files the real
// tool would make, so setup can be followed from start to finish without installing or downloading anything. What a
// fake says before it exits is written synchronously (fs.writeSync): on Linux and macOS a pipe takes writes
// asynchronously, and process.exit() drops what has not gone out yet.

const FAKE_PLAYWRIGHT_CLI = `
const fs = require('node:fs');
const path = require('node:path');
fs.appendFileSync(process.env.FAKE_LOG, JSON.stringify({ tool: 'playwright', args: process.argv.slice(2), browsers: process.env.PLAYWRIGHT_BROWSERS_PATH }) + '\\n');
console.log('NOISE: downloading chromium-headless-shell');
if (process.env.FAKE_FAIL === 'browser') { fs.writeSync(2, 'Failed to download chromium-headless-shell\\n'); process.exit(1); }
if (process.env.FAKE_FAIL === 'browser-silent') process.exit(0); // says nothing, makes nothing
fs.mkdirSync(path.join(process.env.PLAYWRIGHT_BROWSERS_PATH, 'chromium_headless_shell-9999'), { recursive: true });
`;

const FAKE_NPM = `
const fs = require('node:fs');
const path = require('node:path');
const args = process.argv.slice(2);
fs.appendFileSync(process.env.FAKE_LOG, JSON.stringify({ tool: 'npm', args, cwd: process.cwd() }) + '\\n');
console.log('NOISE: added 1 package');
if (process.env.FAKE_FAIL === 'npm') { fs.writeSync(2, 'npm error code E404\\n'); process.exit(1); }
if (process.env.FAKE_FAIL === 'npm-silent') process.exit(0); // says nothing, makes nothing
const dir = path.join(process.cwd(), 'node_modules', 'playwright-core');
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, 'package.json'), '{ "name": "playwright-core", "version": "9.9.9" }');
fs.writeFileSync(path.join(dir, 'cli.js'), ${JSON.stringify(FAKE_PLAYWRIGHT_CLI)});
`;

const FAKE_VENV_PYTHON = `
const fs = require('node:fs');
const args = process.argv.slice(2);
fs.appendFileSync(process.env.FAKE_LOG, JSON.stringify({ tool: 'venv-python', args }) + '\\n');
console.log('NOISE: Collecting six');
if (process.env.FAKE_FAIL === 'pip' && args.includes('pip')) {
  for (let i = 0; i < 3000; i++) fs.writeSync(2, 'NOISE line ' + i + '\\n');
  fs.writeSync(2, 'ERROR: No matching distribution found for six==0\\n');
  process.exit(1);
}
if (process.env.FAKE_FAIL === 'import' && args[0] === '-I' && args[1] === '-c') { fs.writeSync(2, 'ImportError: libonnxruntime.dylib not loaded\\n'); process.exit(1); }
`;

const FAKE_PYTHON = `
const fs = require('node:fs');
const path = require('node:path');
const args = process.argv.slice(2);
if (args[1] === '-c') { fs.writeSync(1, (process.env.FAKE_PYTHON_VERSION || '3.11.4') + '\\n'); process.exit(0); } // doctor asking for the version
fs.appendFileSync(process.env.FAKE_LOG, JSON.stringify({ tool: 'python', args, self: process.argv[1] }) + '\\n');
const dir = args[args.length - 1];
fs.mkdirSync(path.join(dir, 'bin'), { recursive: true });
const file = path.join(dir, 'bin', 'python');
fs.writeFileSync(file, '#!' + process.execPath + '\\n' + ${JSON.stringify(FAKE_VENV_PYTHON)});
fs.chmodSync(file, 0o755);
`;

function fakeNode(dir, name, source) {
  mkdirSync(dir, { recursive: true });
  const file = join(dir, name);
  writeFileSync(file, `#!${process.execPath}\n${source}`);
  chmodSync(file, 0o755);
  return file;
}

/** A library folder with the files setup reads, and a PATH that holds nothing but a fake python3.11 and npm. */
function lab({ assets = [] } = {}) {
  const lib = tmpDir('lib 目录');
  const bin = tmpDir('bin 工具');
  const log = join(tmpDir('log'), 'calls.jsonl');
  writeJson(join(lib, 'cli/setup/assets.json'), assets);
  write(lib, 'requirements.lock', `six==1.17.0 \\\n    --hash=sha256:${'0'.repeat(64)}\n`);
  writeJson(join(lib, 'package.json'), { name: 'lab', dependencies: { 'playwright-core': '9.9.9' } });
  write(lib, 'package-lock.json', '{ "lockfileVersion": 3 }\n');
  fakeNode(bin, 'python3.11', FAKE_PYTHON);
  fakeNode(bin, 'npm', FAKE_NPM);
  const calls = () => (existsSync(log) ? readFileSync(log, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line)) : []);
  return { lib, bin, log, calls, env: { PATH: bin, FAKE_LOG: log } };
}

/** setup() in a lab, with its messages collected. */
async function runSetup(l, options = {}) {
  const out = sink();
  const result = await setup({ yes: true, libDir: l.lib, env: l.env, stdout: out, ...options });
  return { ...result, text: out.text };
}

const FONT = 'font bytes';
const MODEL = 'model bytes';
const SPEECH = 'speech bytes';

/** A server for three small files, and the assets.json entries that pin them. */
async function assetLab(t, routes = {}) {
  const server = await serve(t, { '/a.ttf': FONT, '/m.onnx': MODEL, '/s.bin': SPEECH, ...routes });
  const assets = [
    entryFor(server, 'a.ttf', FONT, { id: 'fonts/a', dest: 'fonts/a.ttf', bytes: 1_500_000, licence: 'OFL-1.1' }),
    entryFor(server, 'm.onnx', MODEL, { id: 'ocr/m', dest: 'models/ocr/m.onnx', bytes: 2_000_000, licence: 'Apache-2.0' }),
    entryFor(server, 's.bin', SPEECH, { id: 'whisper/small/s.bin', dest: 'models/whisper/small/s.bin', bytes: 3_000_000, licence: 'MIT' }),
  ];
  return { server, assets, ...lab({ assets }) };
}

const toolsOf = (calls) => calls.map((call) => call.tool);
const recorded = (lib) => JSON.parse(read(lib, '.setup.json')).installed;

test('setup without --yes downloads nothing, and says how much it would download', async (t) => {
  const l = await assetLab(t);
  const before = readdirSync(l.lib).sort();
  const r = await runSetup(l, { yes: false });
  assert.equal(l.server.calls.length, 0);
  assert.deepEqual(l.calls(), [], 'no tool was run either');
  assert.deepEqual(readdirSync(l.lib).sort(), before, 'and nothing was written');
  assert.deepEqual([r.installed, r.skipped], [[], []]);
  assert.match(r.text, /--yes/);
  assert.match(r.text, /download about \d/);
  assert.match(r.text, /6\.5 MB/, 'the pinned sizes of the three files, added up');
});

test('setup counts only what is still missing, and --only narrows it', async (t) => {
  const l = await assetLab(t);
  let r = await runSetup(l, { yes: false, only: ['fonts', 'ocr'] });
  assert.match(r.text, /3\.5 MB/);
  assert.doesNotMatch(r.text, /venv|browser|Python/i, 'only the chosen items are listed');
  r = await runSetup(l, { yes: false, only: ['whisper/small'] });
  assert.match(r.text, /3\.0 MB/);
  r = await runSetup(l, { yes: false, only: ['whisper'] });
  assert.match(r.text, /3\.0 MB/, 'a folder name picks everything under it');
  r = await runSetup(l, { yes: false, only: ['whisper/smal'] }).catch((err) => err);
  assert.match(String(r), /unknown setup item 'whisper\/smal'/, 'a name must match whole parts');
});

test('setup installs the venv, the packages, the browser and every asset, in that order, and records each', async (t) => {
  let toolsAtFirstFetch;
  let l;
  const server = await serve(t, {
    '/a.ttf': () => {
      toolsAtFirstFetch ??= toolsOf(l.calls());
      return FONT;
    },
    '/m.onnx': MODEL,
  });
  const assets = [
    entryFor(server, 'a.ttf', FONT, { id: 'fonts/a', dest: 'fonts/a.ttf', bytes: 10, licence: 'OFL-1.1' }),
    entryFor(server, 'm.onnx', MODEL, { id: 'ocr/m', dest: 'models/ocr/m.onnx', bytes: 11, licence: 'Apache-2.0' }),
  ];
  l = lab({ assets });

  const r = await runSetup(l);
  assert.deepEqual(r.installed, ['venv', 'npm', 'browser', 'fonts/a', 'ocr/m']);
  assert.deepEqual(r.skipped, []);

  // the venv is made by the Python doctor found, then the pinned packages are installed with the venv's own pip
  const calls = l.calls();
  assert.deepEqual(toolsOf(calls), ['python', 'venv-python', 'venv-python', 'venv-python', 'npm', 'playwright']);
  assert.deepEqual(toolsAtFirstFetch, toolsOf(calls), 'every asset comes after the tools');
  const python = calls[0];
  const [pip, ...imports] = calls.filter((call) => call.tool === 'venv-python');
  assert.equal(python.self, join(l.bin, 'python3.11'));
  assert.deepEqual(python.args, ['-I', '-m', 'venv', '--clear', join(l.lib, '.venv')]);
  assert.deepEqual(pip.args.slice(0, 3), ['-I', '-m', 'pip']);
  assert.ok(pip.args.includes('install') && pip.args.includes('--require-hashes'));
  assert.equal(pip.args[pip.args.indexOf('-r') + 1], join(l.lib, 'requirements.lock'));
  assert.ok(pip.args.includes('--no-input') && pip.args.includes('--disable-pip-version-check'), 'no prompts, no version check call');
  assert.ok(pip.args.join(' ').includes('--only-binary :all:'), 'nothing is built from source');
  assert.ok(imports.every((call) => call.args[0] === '-I' && call.args[1] === '-c' && /^import /.test(call.args[2])), 'the packages are tried');
  assert.match(imports.map((call) => call.args[2]).join('\n'), /faster_whisper[\s\S]*rapidocr/);

  // npm packages come from the lock only, then the pinned playwright-core installs the pinned browser
  const npm = calls.find((call) => call.tool === 'npm');
  assert.deepEqual(npm.args, ['ci', '--ignore-scripts', '--no-audit', '--no-fund']);
  assert.equal(realpathSync(npm.cwd), realpathSync(l.lib));
  const playwright = calls.find((call) => call.tool === 'playwright');
  assert.deepEqual(playwright.args, ['install', 'chromium-headless-shell']);
  assert.equal(playwright.browsers, join(l.lib, '.browsers'));

  assert.equal(read(l.lib, 'fonts/a.ttf'), FONT);
  assert.equal(read(l.lib, 'models/ocr/m.onnx'), MODEL);
  assert.deepEqual(recorded(l.lib), {
    venv: sha256(read(l.lib, 'requirements.lock')),
    npm: sha256(read(l.lib, 'package-lock.json')),
    browser: '9.9.9',
    'fonts/a': sha256(FONT),
    'ocr/m': sha256(MODEL),
  });
});

test('setup says so when a download has to be tried again', async (t) => {
  let busy = 1;
  const l = await assetLab(t, { '/a.ttf': () => (busy-- > 0 ? { status: 503, body: 'busy' } : FONT) });
  const r = await runSetup(l, { only: ['fonts'], retryPauseMs: 0 });
  assert.deepEqual(r.installed, ['fonts/a']);
  assert.match(r.text, /^ {2}fonts\/a: .*HTTP 503.*trying again$/m);
});

test('a second setup finds everything in place and does nothing', async (t) => {
  const l = await assetLab(t);
  await runSetup(l);
  const calls = l.calls().length;
  const fetched = l.server.calls.length;

  const r = await runSetup(l);
  assert.deepEqual(r.installed, []);
  assert.deepEqual(r.skipped, ['venv', 'npm', 'browser', 'fonts/a', 'ocr/m', 'whisper/small/s.bin']);
  assert.equal(l.calls().length, calls, 'no tool ran again');
  assert.equal(l.server.calls.length, fetched, 'nothing was downloaded again');
  assert.match(r.text, /already installed/i);

  const quiet = await runSetup(l, { yes: false });
  assert.deepEqual([quiet.installed, quiet.skipped.length], [[], 6], 'without --yes there is nothing to ask for');
  assert.doesNotMatch(quiet.text, /--yes/);
});

test('a changed requirements.lock, package-lock.json or asset pin installs just that item again', async (t) => {
  let fontBody = FONT;
  const l = await assetLab(t, { '/a.ttf': () => fontBody });
  await runSetup(l);

  write(l.lib, 'requirements.lock', `six==1.17.1 \\\n    --hash=sha256:${'1'.repeat(64)}\n`);
  let r = await runSetup(l);
  assert.deepEqual(r.installed, ['venv']);
  assert.equal(l.calls().filter((call) => call.tool === 'python').length, 2);
  assert.equal(recorded(l.lib).venv, sha256(read(l.lib, 'requirements.lock')));

  write(l.lib, 'package-lock.json', '{ "lockfileVersion": 3, "changed": true }\n');
  r = await runSetup(l);
  assert.deepEqual(r.installed, ['npm']);

  fontBody = 'a newer font';
  l.server.calls.length = 0;
  writeJson(join(l.lib, 'cli/setup/assets.json'), l.assets.map((e) => (e.id === 'fonts/a' ? { ...e, sha256: sha256(fontBody) } : e)));
  r = await runSetup(l);
  assert.deepEqual([r.installed, l.server.calls.map((c) => c.path)], [['fonts/a'], ['/a.ttf']]);
  assert.equal(read(l.lib, 'fonts/a.ttf'), fontBody);
  assert.equal(recorded(l.lib)['fonts/a'], sha256(fontBody));
});

test('setup keeps what it has verified when something later fails, and a rerun carries on from there', async (t) => {
  const l = await assetLab(t, { '/m.onnx': 'not the pinned model' });
  await assert.rejects(runSetup(l), /ocr\/m.*sha256|sha256.*ocr\/m/);
  assert.deepEqual(Object.keys(recorded(l.lib)), ['venv', 'npm', 'browser', 'fonts/a'], 'only what verified is recorded');
  assert.equal(existsSync(join(l.lib, 'models/ocr/m.onnx')), false);
  assert.equal(existsSync(join(l.lib, 'models/ocr/m.onnx.part')), false);
  assert.equal(existsSync(join(l.lib, 'models/whisper')), false, 'it stopped at the first failure');

  const server = await serve(t, { '/m.onnx': MODEL, '/s.bin': SPEECH });
  const entries = l.assets.map((e) => ({ ...e, url: e.url.replace(l.server.url, server.url) }));
  writeJson(join(l.lib, 'cli/setup/assets.json'), entries);
  const r = await runSetup(l);
  assert.deepEqual(r.installed, ['ocr/m', 'whisper/small/s.bin']);
  assert.deepEqual(r.skipped, ['venv', 'npm', 'browser', 'fonts/a']);
  assert.deepEqual(server.calls.map((c) => c.path), ['/m.onnx', '/s.bin']);
});

test('a file that is there and right, but not recorded, is verified, kept and recorded', async (t) => {
  const l = await assetLab(t);
  await runSetup(l);
  rmSync(join(l.lib, '.setup.json'));
  const fetched = l.server.calls.length;

  const r = await runSetup(l, { only: ['fonts', 'ocr', 'whisper'] });
  assert.deepEqual([r.installed, r.skipped], [[], ['fonts/a', 'ocr/m', 'whisper/small/s.bin']]);
  assert.equal(l.server.calls.length, fetched, 'hashed, not downloaded again');
  assert.deepEqual(Object.keys(recorded(l.lib)), ['fonts/a', 'ocr/m', 'whisper/small/s.bin']);
});

test('--only installs the named items and leaves the rest alone', async (t) => {
  const l = await assetLab(t);
  const r = await runSetup(l, { only: ['fonts', 'browser'] });
  assert.deepEqual(r.installed, ['npm', 'browser', 'fonts/a'], 'the browser needs the npm package, so that comes with it');
  assert.deepEqual(toolsOf(l.calls()), ['npm', 'playwright']);
  assert.deepEqual(l.server.calls.map((c) => c.path), ['/a.ttf']);
  assert.equal(existsSync(join(l.lib, '.venv')), false);
  assert.deepEqual(Object.keys(recorded(l.lib)), ['npm', 'browser', 'fonts/a']);

  await assert.rejects(runSetup(l, { only: ['venv', 'nope'] }), /unknown setup item 'nope'/);
  assert.equal(existsSync(join(l.lib, '.venv')), false, 'a typo stops everything before anything runs');
});

test('setup uses the Python that doctor found, SCENEDESK_PYTHON included', async (t) => {
  const l = await assetLab(t);
  const mine = fakeNode(tmpDir('my python'), 'python-mine', FAKE_PYTHON);
  rmSync(join(l.bin, 'python3.11'));
  const r = await runSetup(l, { only: ['venv'], env: { ...l.env, SCENEDESK_PYTHON: mine } });
  assert.deepEqual(r.installed, ['venv']);
  assert.equal(l.calls()[0].self, mine);
});

test('setup without a usable Python stops before it downloads anything, and says what to do', async (t) => {
  const l = await assetLab(t);
  await assert.rejects(runSetup(l, { env: { ...l.env, FAKE_PYTHON_VERSION: '3.9.1' } }), /Python 3\.11 or newer.*python3\.11 3\.9\.1/s);
  rmSync(join(l.bin, 'python3.11'));
  await assert.rejects(runSetup(l), /Python 3\.11 or newer.*SCENEDESK_PYTHON/s);
  assert.equal(l.server.calls.length, 0);
  assert.deepEqual(l.calls(), []);
  assert.equal(existsSync(join(l.lib, '.setup.json')), false);
});

test('when a tool fails, setup says which step and shows the end of the tool output, and records nothing for it', async (t) => {
  for (const [fail, step, shown, kept] of [
    ['pip', /pip/, /No matching distribution found for six==0/, []],
    ['import', /import|packages/i, /ImportError: libonnxruntime\.dylib not loaded/, []],
    ['npm', /npm/, /npm error code E404/, ['venv']],
    ['browser', /browser/i, /Failed to download chromium-headless-shell/, ['venv', 'npm']],
    ['npm-silent', /npm/, /still missing after it was installed/, ['venv']],
    ['browser-silent', /browser/, /still missing after it was installed/, ['venv', 'npm']],
  ]) {
    const l = await assetLab(t);
    await assert.rejects(runSetup(l, { env: { ...l.env, FAKE_FAIL: fail } }), (err) => step.test(err.message) && shown.test(err.message), fail);
    assert.equal(l.server.calls.length, 0, `${fail}: no asset was fetched`);
    const done = existsSync(join(l.lib, '.setup.json')) ? Object.keys(recorded(l.lib)) : [];
    assert.deepEqual(done, kept, fail);
  }
});

test('an item that is installed again loses its record first, so a failure leaves no false claim', async (t) => {
  let fontBody = FONT;
  const l = await assetLab(t, { '/a.ttf': () => fontBody });
  const status = async () => Object.fromEntries((await doctor(l.env, { libDir: l.lib })).items.map((item) => [item.name, item]));
  await runSetup(l);
  let s = await status();
  assert.deepEqual([s.venv.ok, s.browser.ok, s.assets.ok], [true, true, true]);

  // a new lock, and pip fails: --clear has emptied the venv, so nothing may say that it is installed
  write(l.lib, 'requirements.lock', `six==1.17.1 \\\n    --hash=sha256:${'1'.repeat(64)}\n`);
  await assert.rejects(runSetup(l, { env: { ...l.env, FAKE_FAIL: 'pip' } }), /pip/);
  assert.deepEqual(Object.keys(recorded(l.lib)), ['npm', 'browser', 'fonts/a', 'ocr/m', 'whisper/small/s.bin'], 'the others are untouched');
  s = await status();
  assert.deepEqual([s.venv.ok, s.browser.ok, s.assets.ok], [false, true, true]);
  assert.match(s.venv.found, /incomplete/);
  assert.match(s.venv.fix, /setup/);

  // a rerun that works records it again
  assert.deepEqual((await runSetup(l)).installed, ['venv']);
  assert.equal((await status()).venv.ok, true);
  assert.equal(recorded(l.lib).venv, sha256(read(l.lib, 'requirements.lock')));

  // a new browser pin, and the download fails: the old browser is still in .browsers, but it is not the pinned one
  writeJson(join(l.lib, 'package.json'), { name: 'lab', dependencies: { 'playwright-core': '9.9.10' } });
  await assert.rejects(runSetup(l, { env: { ...l.env, FAKE_FAIL: 'browser' } }), /browser/);
  assert.equal('browser' in recorded(l.lib), false);
  s = await status();
  assert.equal(s.browser.ok, false);
  assert.match(s.browser.found, /incomplete/);
  assert.equal(s.venv.ok, true);
  assert.deepEqual((await runSetup(l)).installed, ['browser']);
  assert.equal(recorded(l.lib).browser, '9.9.10');

  // a new font pin, and the download is the wrong file: the old file stays, and it is not counted
  fontBody = 'a newer font';
  const pin = (body) => writeJson(join(l.lib, 'cli/setup/assets.json'), l.assets.map((e) => (e.id === 'fonts/a' ? { ...e, sha256: sha256(body) } : e)));
  pin('the font that was pinned');
  await assert.rejects(runSetup(l), /fonts\/a.*sha256/);
  assert.equal('fonts/a' in recorded(l.lib), false);
  assert.equal(read(l.lib, 'fonts/a.ttf'), FONT, 'the file that was there stays until a good one replaces it');
  s = await status();
  assert.deepEqual([s.assets.ok, s.assets.found], [false, '2 of 3 present']);
  pin(fontBody);
  assert.deepEqual((await runSetup(l)).installed, ['fonts/a']);
  assert.equal((await status()).assets.ok, true);
});

test('setup reports its own progress, and shows what a tool printed only when that tool fails', async (t) => {
  const l = await assetLab(t);
  const r = await runSetup(l);
  assert.doesNotMatch(r.text, /NOISE/, 'the tools were chatty, and none of it is shown');
  assert.match(r.text, /^\[1\/6\] venv: Python packages in \.venv \(about 145 MB\)$/m);
  assert.match(r.text, /^\[4\/6\] fonts\/a: fonts\/a\.ttf \(1\.5 MB\)$/m);
  assert.match(r.text, /^Setup finished: 6 installed, 0 already in place\.$/m);

  const failing = await assetLab(t);
  const err = await runSetup(failing, { env: { ...failing.env, FAKE_FAIL: 'pip' } }).catch((e) => e);
  assert.match(err.message, /No matching distribution found/);
  assert.match(err.message, /NOISE line 2999/, 'the end of the output is kept');
  assert.doesNotMatch(err.message, /NOISE line 0\n/, 'the start of it is not');
  assert.ok(err.message.length < 6000, `${err.message.length} characters`);
  assert.match(err.message, /Setup stopped at venv\..*running it again/s);
});

test('a tool that is not there is named in the error', async (t) => {
  const l = await assetLab(t);
  rmSync(join(l.bin, 'npm'));
  await assert.rejects(runSetup(l, { only: ['npm'] }), /installing the npm packages: cannot run npm \(ENOENT\)/);
  assert.equal(existsSync(join(l.lib, '.setup.json')), false);
});

test('doctor agrees with setup: after a setup, every item setup installs is ok', async (t) => {
  const l = await assetLab(t);
  const before = await doctor(l.env, { libDir: l.lib });
  assert.deepEqual(before.items.filter((i) => ['venv', 'browser', 'assets'].includes(i.name)).map((i) => i.ok), [false, false, false]);

  await runSetup(l);
  const after = Object.fromEntries((await doctor(l.env, { libDir: l.lib })).items.map((item) => [item.name, item]));
  assert.deepEqual([after.venv.ok, after.browser.ok, after.assets.ok], [true, true, true]);
  assert.equal(after.assets.found, '3 of 3 present');
});

// ---------------------------------------------------------------- the command line

test('setup arguments: --yes or -y, --only with a comma-separated or repeated list, and --help or -h', () => {
  assert.deepEqual(parseArgs([]), { yes: false, only: undefined, help: false });
  assert.deepEqual(parseArgs(['--yes']), { yes: true, only: undefined, help: false });
  assert.deepEqual(parseArgs(['-y', '--only', 'venv,browser']), { yes: true, only: ['venv', 'browser'], help: false });
  assert.deepEqual(parseArgs(['--only=fonts', '--only', 'ocr,whisper/small']), { yes: false, only: ['fonts', 'ocr', 'whisper/small'], help: false });
  assert.equal(parseArgs(['--help']).help, true);
  assert.equal(parseArgs(['-h']).help, true);
  for (const bad of [['--wat'], ['fonts'], ['--only'], ['--only', ''], ['--only', ','], ['--yes=1']]) {
    assert.throws(() => parseArgs(bad), /unknown option|--only needs/, JSON.stringify(bad));
  }
});

test('the setup command prints the plan without --yes, exits 0, and passes errors on as exit code 1', async (t) => {
  const l = await assetLab(t);
  const stdout = sink();
  const stderr = sink();
  const code = await run(['--only', 'fonts,ocr'], { libDir: l.lib, env: l.env, stdout, stderr });
  assert.equal(code, 0);
  assert.match(stdout.text, /3\.5 MB/);
  assert.equal(stderr.text, '');
  assert.equal(l.server.calls.length, 0);

  const failed = await run(['--yes', '--only', 'nope'], { libDir: l.lib, env: l.env, stdout, stderr });
  assert.equal(failed, 1);
  assert.match(stderr.text, /^scenedesk setup: unknown setup item 'nope'/);
  assert.doesNotMatch(stderr.text, /\n\s+at /, 'a message, not a stack trace');
});

test('the real CLI: setup --help prints the usage on stdout, exits 0 and installs nothing', () => {
  const r = spawnSync(process.execPath, [CLI, 'setup', '--help'], { env: { PATH: '/nonexistent', SCENEDESK_HOME: tmpHome().root }, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^usage: scenedesk setup \[--yes\]/);
  assert.equal(r.stderr, '');
});

test('the real CLI: setup rejects an unknown option with exit code 2 and the usage line', () => {
  const r = spawnSync(process.execPath, [CLI, 'setup', '--wat'], { env: { PATH: '/nonexistent', SCENEDESK_HOME: tmpHome().root }, encoding: 'utf8' });
  assert.equal(r.status, 2);
  assert.match(r.stderr, /unknown option --wat/);
  assert.match(r.stderr, /usage: scenedesk setup \[--yes\] \[--only <item>\[,<item>\.\.\.\]\]/);
});
