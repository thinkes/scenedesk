// Task 9: the pre-render checks and the render estimate.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { estimateRender } from '../engine/render/estimate.mjs';
import { prerenderChecks } from '../engine/render/prerender.mjs';
import { copyFixture, fixturePath } from './helpers/page.mjs';

const CASES = [
  ['bad-pageerror', 'load'],
  ['bad-ready', 'ready'],
  ['bad-blank', 'first-frame'],
  ['bad-random', 'random'],
  ['bad-network', 'network'],
  ['bad-font', 'fonts'],
  ['bad-glcontext', 'webgl'],
  ['glyphs', 'glyphs'],
];

for (const [fixture, check] of CASES) {
  test(`${fixture} fails only ${check}`, async () => {
    const r = await prerenderChecks(fixturePath(fixture), { raster: 'software', readyTimeoutMs: 3000 });
    assert.deepEqual(r.items.filter((i) => !i.ok).map((i) => i.check), [check], JSON.stringify(r.items.filter((i) => !i.ok)));
    assert.equal(r.status, 'fail');
  });
}

test('good passes everything', async () => {
  const r = await prerenderChecks(fixturePath('good'), { raster: 'software' });
  assert.equal(r.status, 'pass', r.summary);
  assert.deepEqual(r.items.map((i) => i.check).sort(), ['first-frame', 'fonts', 'glyphs', 'load', 'network', 'random', 'ready', 'repeatable', 'webgl', 'workers']);
});

test('the estimate is positive and scales with workers', async () => {
  const d = copyFixture('good');
  const a = await estimateRender(d, { workers: 1, raster: 'software' });
  const b = await estimateRender(d, { workers: 4, raster: 'software' });
  assert.ok(a.perFrameMs > 0 && a.frames === 216);
  // two measurements of the frame time differ under load, so compare the estimates per measured millisecond
  const perMs = (e) => e.seconds / e.perFrameMs;
  assert.ok(Math.abs(perMs(a) / perMs(b) - 4) < 1e-9);
});
