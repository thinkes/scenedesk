// Task 4: the local server, the browser launch and raster detection.
import assert from 'node:assert/strict';
import { symlinkSync } from 'node:fs';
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
