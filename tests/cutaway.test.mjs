// The line-art cutaway style: the solids project and come apart as they should, a cutaway opens a part toward the
// viewer, every part draws through the page, each transition looks like itself, and a frame is the same on every load.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { prerenderChecks } from '../engine/render/prerender.mjs';
import { sha256 } from '../lib/hash.mjs';
import { assemble, KINDS, makeView, placePoint } from '../styles/cutaway/engine/solid.js';
import { fixturePath, openFilm } from './helpers/page.mjs';

const close = (a, b, eps = 1e-6) => Math.abs(a - b) < eps;

test('the view projects the centre to its anchor, and a part pulled apart moves along its explode vector', () => {
  const view = makeView({ x: 400, y: 300, yaw: -30, pitch: 22, scale: 2 });
  const [x, y] = view.project([0, 0, 0]);
  assert.ok(close(x, 400) && close(y, 300), `the origin lands on the anchor (${x}, ${y})`);
  const [, up] = view.project([0, 100, 0]);
  assert.ok(up < 300, 'y is up: a point above the origin is higher in the frame');
  const part = { id: 'cap', kind: 'box', size: { w: 10, h: 10, d: 10 }, at: [0, 50, 0], explode: [0, 120, 0] };
  assert.deepEqual(placePoint(part, [0, 0, 0], 0), [0, 50, 0]);
  assert.deepEqual(placePoint(part, [0, 0, 0], 1), [0, 170, 0]);
  assert.deepEqual(placePoint(part, [0, 0, 0], 0.5), [0, 110, 0]);
});

test('every kind of part has faces, a cutaway adds section faces, and a ghost stays see-through', () => {
  const view = makeView({ x: 0, y: 0, yaw: -30, pitch: 22 });
  const sizes = { box: { w: 60, h: 40, d: 50 }, cylinder: { r: 30, h: 60 }, cone: { r1: 30, r2: 10, h: 40 }, sphere: { r: 25 }, gear: { r: 40, h: 12, teeth: 10 } };
  for (const kind of KINDS) {
    const [P] = assemble([{ id: kind, kind, size: sizes[kind] }], view);
    assert.ok(P.faces.length > 0, `${kind} has faces`);
    assert.ok(P.faces.some((f) => f.front), `${kind} shows a face to the viewer`);
  }
  const casing = { id: 'casing', kind: 'cylinder', size: { r: 70, h: 160 }, wall: 10, cut: true };
  const shut = assemble([casing], view, { cut: 0 })[0];
  const open = assemble([casing], view, { cut: 1 })[0];
  assert.equal(shut.faces.filter((f) => f.kind === 'section').length, 0, 'closed: no cut faces');
  assert.ok(open.faces.some((f) => f.kind === 'section'), 'cut open: its cut faces show, to be lined');
  assert.ok(open.faces.some((f) => f.kind === 'inside'), 'cut open: its inside shows');
});

test('a part inside a cut-open casing is drawn between the casing’s far faces and its near ones', () => {
  const view = makeView({ x: 0, y: 0, yaw: -28, pitch: 20 });
  const order = assemble([
    { id: 'casing', kind: 'cylinder', size: { r: 70, h: 160 }, wall: 10, cut: true },
    { id: 'piston', kind: 'cylinder', size: { r: 58, h: 30 }, at: [0, 20, 0] },
  ], view, { cut: 1 });
  assert.deepEqual(order.map((P) => `${P.id}${P.half ? `/${P.half}` : ''}`), ['casing/back', 'piston', 'casing/front']);
  const [back, , front] = order;
  assert.ok(front.faces.some((f) => f.kind === 'section'), 'the cut faces, near the viewer, come after the piston');
  assert.ok(back.faces.some((f) => f.kind === 'inside' && f.front), 'the far inside wall comes before it');
  assert.equal(back.faces.length + front.faces.length, assemble([order[0].part], view, { cut: 1 })[0].faces.length, 'every face once');
});

test('machines, flows, callouts, dimensions and the title block render without pre-render failures', async () => {
  const result = await prerenderChecks(fixturePath('cutaway'), { raster: 'software' });
  assert.equal(result.status, 'pass', JSON.stringify(result.items?.filter((i) => i.status === 'fail'), null, 1));
});

test('the grid is the same on every load, the flow moves, and each transition changes the picture', async (t) => {
  const hashes = [];
  for (let i = 0; i < 2; i++) {
    const open = await openFilm(fixturePath('cutaway'));
    t.after(() => open.close());
    const at = async (time) => {
      await open.page.evaluate((s) => {
        window.__scenedesk.setTime(s * 1000);
        window.film.render(s);
      }, time);
      return sha256(await open.page.screenshot({ type: 'png' }));
    };
    // the flow at rest and a moment later (s1), then inside each transition: detail view 3, scan line 6, split 9,
    // zoom-through 12, and the push in s5 (12 → 13.9)
    hashes.push([await at(2.5), await at(2.8), await at(3.5), await at(6.5), await at(9.5), await at(12.5), await at(13.5)]);
    if (i === 0) {
      // a frame is the same whatever was drawn before it: the zoom-through's margins show paper, not the last frame
      await at(2.5);
      assert.equal(await at(12.5), hashes[0][5], 'the zoom-through frame does not depend on the frame before it');
    }
  }
  assert.deepEqual(hashes[0], hashes[1]);
  assert.equal(new Set(hashes[0]).size, hashes[0].length, 'seven different pictures');
});
