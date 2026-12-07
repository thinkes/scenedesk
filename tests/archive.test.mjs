// The archive style: a thing laid on the table lands where it is placed, every part draws through the page, the
// loupe magnifies what is under it, each transition looks like itself with the table kept still, and a frame is
// the same on every load.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { prerenderChecks } from '../engine/render/prerender.mjs';
import { sha256 } from '../lib/hash.mjs';
import { placer } from '../styles/archive/engine/desk.js';
import { fixturePath, openFilm } from './helpers/page.mjs';

const kit = { size: { w: 1920, h: 1080 } };

test('a thing slides onto the table from below and lands where it is placed, at its angle', () => {
  const start = placer(kit, { x: 600, y: 500, rotate: 10, p: 0 });
  const end = placer(kit, { x: 600, y: 500, rotate: 10, p: 1 });
  assert.ok(start.cy > 500 + 600, 'it starts below the frame');
  assert.deepEqual([end.cx, end.cy], [600, 500]);
  assert.ok(Math.abs(end.angle - (10 * Math.PI) / 180) < 1e-9);
  const [x, y] = end.at(100, 0);
  assert.ok(Math.abs(x - (600 + 100 * Math.cos(end.angle))) < 1e-9 && Math.abs(y - (500 + 100 * Math.sin(end.angle))) < 1e-9);
  const still = placer(kit, { x: 600, y: 500, p: 0.2, enter: 'none' });
  assert.deepEqual([still.cx, still.cy, still.alpha], [600, 500, 1]);
  assert.equal(placer(kit, { x: 600, y: 500, p: 0.25, enter: 'fade' }).alpha, 0.25);
});

test('documents, prints, slides, negatives and the tools render without pre-render failures', async () => {
  const result = await prerenderChecks(fixturePath('archive'), { raster: 'software' });
  assert.equal(result.status, 'pass', JSON.stringify(result.items?.filter((i) => i.status === 'fail'), null, 1));
});

test('a frame is the same on every load; the loupe and each transition change the picture; the table stays put', async (t) => {
  const hashes = [];
  for (let i = 0; i < 2; i++) {
    const open = await openFilm(fixturePath('archive'));
    t.after(() => open.close());
    const at = async (time) => {
      await open.page.evaluate((s) => {
        window.__scenedesk.setTime(s * 1000);
        window.film.render(s);
      }, time);
      return sha256(await open.page.screenshot({ type: 'png' }));
    };
    // before and after the loupe goes down (2 → 2.8); inside each transition: slide-change 6, light-dim 9,
    // loupe-zoom 12, zoom-through 14
    hashes.push([await at(1.9), await at(2.9), await at(6.5), await at(9.6), await at(12.5), await at(14.4)]);
  }
  assert.deepEqual(hashes[0], hashes[1]);
  assert.equal(new Set(hashes[0]).size, hashes[0].length, 'six different pictures');
  // inside a slide-change, a corner of the frame that no paper crosses is the bare table, as it is outside it
  const open = await openFilm(fixturePath('archive'));
  t.after(() => open.close());
  const corner = async (time) => open.page.evaluate((s) => {
    window.__scenedesk.setTime(s * 1000);
    window.film.render(s);
    const c = document.querySelector('body > canvas');
    const g = document.createElement('canvas');
    g.width = c.width;
    g.height = c.height;
    g.getContext('2d').drawImage(c, 0, 0);
    return [...g.getContext('2d').getImageData(2, 2, 1, 1).data];
  }, time);
  const before = await corner(5.9);
  const during = await corner(6.2);
  assert.ok(before.every((v, i) => Math.abs(v - during[i]) <= 2), `the table at the corner stays (${before} / ${during})`);
});
