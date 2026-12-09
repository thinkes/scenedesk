// Task 4: the local server, the browser launch and raster detection.
import assert from 'node:assert/strict';
import { symlinkSync } from 'node:fs';
import { request } from 'node:http';
import { join } from 'node:path';
import { test } from 'node:test';
import { classifyRenderer, launchBrowser } from '../engine/render/browser.mjs';
import { startServer } from '../engine/render/server.mjs';
import { tmpDir, write } from './helpers/index.mjs';
import { openFixture, REPO, text } from './helpers/page.mjs';

test('classifyRenderer tells GPUs from software rasterisers', () => {
  assert.equal(classifyRenderer('ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)'), 'gpu');
  assert.equal(classifyRenderer('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)'), 'software');
  assert.equal(classifyRenderer('llvmpipe (LLVM 17.0.6, 256 bits)'), 'software');
});

test('serves a CJK and space path; refuses traversal, symlink escapes and hidden files', async () => {
  const d = tmpDir('测试 film');
  write(d, 'a b.html', 'ok');
  write(d, '.secret', 'no');
  symlinkSync('/etc/hosts', join(d, 'h'));
  const s = await startServer({ filmDir: d, libDir: REPO });
  try {
    assert.equal(await text(`${s.url}/a%20b.html`), 'ok');
    for (const p of ['/..%2f..%2fetc/hosts', '/h', '/.secret', '/%2e%2e/x', '/@scenedesk/cli/scenedesk.mjs']) {
      const res = await fetch(s.url + p);
      assert.equal(res.status, 404, p);
      assert.equal(res.headers.get('cache-control'), 'no-store');
    }
    assert.equal((await fetch(`${s.url}/a%20b.html`, { method: 'POST' })).status, 404);
  } finally {
    await s.close();
  }
});

test('serves the engine with a JavaScript type, and byte ranges', async () => {
  const d = tmpDir('range');
  write(d, 'v.txt', '0123456789');
  const s = await startServer({ filmDir: d, libDir: REPO });
  try {
    const js = await fetch(`${s.url}/@scenedesk/engine/runtime/random.js`);
    assert.equal(js.status, 200);
    assert.match(js.headers.get('content-type'), /text\/javascript/);
    const part = await fetch(`${s.url}/v.txt`, { headers: { Range: 'bytes=2-4' } });
    assert.equal(part.status, 206);
    assert.equal(await part.text(), '234');
  } finally {
    await s.close();
  }
});

/** A raw request, so the Host and Origin headers can be anything (fetch() fills them in itself). */
function rawRequest(url, { method = 'GET', headers = {}, body } = {}) {
  return new Promise((resolveRequest, reject) => {
    const req = request(url, { method, headers }, (res) => {
      res.resume();
      res.on('end', () => resolveRequest(res.statusCode));
    });
    req.on('error', reject);
    req.end(body);
  });
}

test('only the names this machine gives the server are answered: another Host (DNS rebinding) is a 403', async () => {
  const d = tmpDir('hosts');
  write(d, 'index.html', 'ok');
  const s = await startServer({ filmDir: d, libDir: REPO });
  const { port } = new URL(s.url);
  try {
    assert.equal(await rawRequest(`${s.url}/index.html`), 200);
    assert.equal(await rawRequest(`${s.url}/index.html`, { headers: { Host: `localhost:${port}` } }), 200);
    for (const host of [`attacker.example:${port}`, 'attacker.example', `127.0.0.1:${Number(port) + 1}`]) {
      assert.equal(await rawRequest(`${s.url}/index.html`, { headers: { Host: host } }), 403, host);
    }
  } finally {
    await s.close();
  }
});

test('a note is taken from the preview page itself, never from a page of another origin', async () => {
  const d = tmpDir('notes');
  const notes = [];
  const s = await startServer({ filmDir: d, libDir: REPO, onNote: async (note) => (notes.push(note), { id: notes.length }) });
  const post = (origin) => rawRequest(`${s.url}/@notes`, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain', ...(origin ? { Origin: origin } : {}) },
    body: JSON.stringify({ t: 1, text: 'too dark' }),
  });
  try {
    assert.equal(await post(s.origin), 201);
    assert.equal(await post(undefined), 201, 'a client that is not a browser sends no Origin');
    assert.equal(await post('https://attacker.example'), 403);
    assert.equal(notes.length, 2);
  } finally {
    await s.close();
  }
});

test('external requests from the page are blocked and recorded', async () => {
  const { blocked, close } = await openFixture('fetch-external');
  try {
    assert.deepEqual(blocked, ['https://example.com/x']);
  } finally {
    await close();
  }
});

test('a software launch reports SwiftShader', async () => {
  const { browser, renderer } = await launchBrowser('software');
  try {
    assert.equal(classifyRenderer(renderer), 'software');
  } finally {
    await browser.close();
  }
});
