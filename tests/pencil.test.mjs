// The coloured-pencil style: a hatch fills its shape and nothing outside it, the paper's tooth is keyed and tiles,
// every part draws through the page, each transition looks like itself, and a frame is the same on every load.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { prerenderChecks } from '../engine/render/prerender.mjs';
import { sha256 } from '../lib/hash.mjs';
import { bounds } from '../styles/coloured-pencil/engine/pencil.js';
import { fixturePath, openFilm } from './helpers/page.mjs';

test('a shape knows its box: points, an ellipse and a box', () => {
  assert.deepEqual(bounds([[10, 20], [50, 5], [30, 60]]), { x: 10, y: 5, w: 40, h: 55 });
  assert.deepEqual(bounds({ x: 100, y: 50, rx: 20, ry: 10 }), { x: 80, y: 40, w: 40, h: 20 });
  assert.deepEqual(bounds({ x: 1, y: 2, w: 3, h: 4 }), { x: 1, y: 2, w: 3, h: 4 });
});

test('a cross-section, plants, cells and the sky render without pre-render failures', async () => {
  const result = await prerenderChecks(fixturePath('pencil'), { raster: 'software' });
  assert.equal(result.status, 'pass', JSON.stringify(result.items?.filter((i) => i.status === 'fail'), null, 1));
});

test('hatching stays inside its shape, the grain is the same on every load, and each transition changes the picture', async (t) => {
  const hashes = [];
  for (let i = 0; i < 2; i++) {
    const open = await openFilm(fixturePath('pencil'));
    t.after(() => open.close());
    const at = async (time) => {
      await open.page.evaluate((s) => {
        window.__scenedesk.setTime(s * 1000);
        window.film.render(s);
      }, time);
      return sha256(await open.page.screenshot({ type: 'png' }));
    };
    // inside each transition: sink 6, colour-wash 9, smudge 12, zoom-through 14; and a push in s5 (12 → 13.9)
    hashes.push([await at(5.9), await at(6.5), await at(9.5), await at(12.5), await at(13.5), await at(14.4)]);
    if (i === 0) {
      // the violet patch (s2) is hatched only inside its box: the paper just outside it is untouched
      const outside = await open.page.evaluate(() => {
        window.__scenedesk.setTime(5900);
        window.film.render(5.9);
        const c = document.querySelector('body > canvas');
        const g = document.createElement('canvas');
        g.width = c.width;
        g.height = c.height;
        const x = g.getContext('2d');
        x.drawImage(c, 0, 0);
        const px = (u, v) => [...x.getImageData(Math.round(c.width * u), Math.round(c.height * v), 1, 1).data];
        return { inside: px(0.68, 0.67), outside: px(0.68, 0.6) };
      });
      const violet = (p) => p[2] - p[1];
      assert.ok(violet(outside.inside) > 20, `inside the patch is violet (${outside.inside})`);
      assert.ok(violet(outside.outside) < 12, `just outside it is paper (${outside.outside})`);
    }
  }
  assert.deepEqual(hashes[0], hashes[1]);
  assert.equal(new Set(hashes[0]).size, hashes[0].length, 'six different pictures');
});
