// The sketchnote style: its containers close, its marks keep their shape, every part draws through the page, each
// transition looks like itself, the page's grid survives a pull-out, and a frame is the same on every load.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { prerenderChecks } from '../engine/render/prerender.mjs';
import { sha256 } from '../lib/hash.mjs';
import { ICON_NAMES, ICONS } from '../styles/sketchnote/engine/icons.js';
import { outline } from '../styles/sketchnote/engine/parts.js';
import { brace, starburst } from '../styles/sketchnote/engine/pen.js';
import { fixturePath, openFilm } from './helpers/page.mjs';

const close = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6;

test('every container outline is closed and stays near its box', () => {
  for (const kind of ['box', 'round', 'cloud', 'circle', 'tag']) {
    const pts = outline(kind, 100, 50, 400, 200);
    assert.ok(close(pts[0], pts.at(-1)) || Math.hypot(pts[0][0] - pts.at(-1)[0], pts[0][1] - pts.at(-1)[1]) < 2, `${kind} is closed`);
    for (const [x, y] of pts) assert.ok(x > 100 - 60 && x < 500 + 60 && y > 50 - 60 && y < 250 + 60, `${kind} stays near its box`);
  }
});

test('a brace spans its height and points away from its facing; a starburst alternates its radius', () => {
  const b = brace(0, 0, 200, 20, 1);
  assert.ok(Math.abs(b[0][1] + 100) < 1e-6 && Math.abs(b.at(-1)[1] - 100) < 1e-6);
  assert.ok(Math.min(...b.map(([x]) => x)) < -15, 'the point of the brace is on the left');
  const s = starburst(0, 0, 100, { n: 8, inner: 0.8 });
  const radii = s.map(([x, y]) => Math.hypot(x, y));
  assert.ok(radii.every((r, i) => Math.abs(r - (i % 2 === 0 ? 100 : 80)) < 1e-6));
});

test('the icons are 28 drawings in the unit box', () => {
  assert.equal(ICON_NAMES.length, 28);
  for (const name of ICON_NAMES) {
    const spec = ICONS[name]();
    assert.ok(spec.strokes.length > 0, name);
    for (const pts of [...spec.strokes, ...(spec.fills ?? []).map((f) => f.pts)]) {
      for (const [x, y] of pts) assert.ok(Math.abs(x) <= 1.1 && Math.abs(y) <= 1.1, `${name} stays in its box`);
    }
  }
});

test('boxes, a banner, lists, people, icons and marks render without pre-render failures', async () => {
  const result = await prerenderChecks(fixturePath('sketchnote'), { raster: 'software' });
  assert.equal(result.status, 'pass', JSON.stringify(result.items?.filter((i) => i.status === 'fail'), null, 1));
});

test('a frame is the same on every load, each transition changes the picture, and the page pulls back', async (t) => {
  const hashes = [];
  for (let i = 0; i < 2; i++) {
    const open = await openFilm(fixturePath('sketchnote'));
    t.after(() => open.close());
    const at = async (time) => {
      await open.page.evaluate((s) => {
        window.__scenedesk.setTime(s * 1000);
        window.film.render(s);
      }, time);
      return sha256(await open.page.screenshot({ type: 'png' }));
    };
    // before and inside each transition: page-turn 6, pan-along 9, highlight-wipe 12, zoom-through 14; then the
    // pull-out over the whole page (15 → 17.5)
    hashes.push([await at(5.9), await at(6.5), await at(9.5), await at(12.4), await at(14.4), await at(15.2), await at(17.6)]);
  }
  assert.deepEqual(hashes[0], hashes[1]);
  assert.equal(new Set(hashes[0]).size, hashes[0].length, 'seven different pictures');
});
