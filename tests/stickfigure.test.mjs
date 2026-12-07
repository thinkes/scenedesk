// The stick-figure style: a person's skeleton keeps its bones, the poses move, every part draws through the page,
// each transition looks like itself, and a frame is the same on every load.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { prerenderChecks } from '../engine/render/prerender.mjs';
import { sha256 } from '../lib/hash.mjs';
import { skeleton } from '../styles/stick-figure/engine/figure.js';
import { partial, resample } from '../styles/stick-figure/engine/marker.js';
import { fixturePath, openFilm } from './helpers/page.mjs';

const POSES = ['stand', 'walk', 'run', 'wave', 'point', 'think', 'shrug', 'cheer', 'slump', 'sit'];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

test('every pose keeps the same bones: arms and legs never stretch', () => {
  const h = 400;
  for (const pose of POSES) {
    for (const t of [0, 0.3, 1.1]) {
      const j = skeleton({ x: 100, y: 500, h, pose, t, facing: 1 });
      for (const [a, b] of [[j.shoulder, j.elbowL], [j.elbowL, j.handL], [j.shoulder, j.elbowR], [j.elbowR, j.handR]]) assert.ok(Math.abs(dist(a, b) - 0.14 * h) < 1e-6, `${pose} arm`);
      for (const [a, b] of [[j.hip, j.kneeL], [j.kneeL, j.footL], [j.hip, j.kneeR], [j.kneeR, j.footR]]) assert.ok(Math.abs(dist(a, b) - 0.22 * h) < 1e-6, `${pose} leg`);
    }
  }
});

test('walking moves the legs, sitting lowers the hips, facing mirrors the pose', () => {
  const a = skeleton({ x: 0, y: 400, h: 400, pose: 'walk', t: 0.1 });
  const b = skeleton({ x: 0, y: 400, h: 400, pose: 'walk', t: 0.4 });
  assert.notDeepEqual(a.footL, b.footL);
  const stand = skeleton({ x: 0, y: 400, h: 400, pose: 'stand' });
  const sit = skeleton({ x: 0, y: 400, h: 400, pose: 'sit' });
  assert.ok(sit.hip[1] > stand.hip[1] + 50);
  const right = skeleton({ x: 0, y: 400, h: 400, pose: 'point', facing: 1 });
  const left = skeleton({ x: 0, y: 400, h: 400, pose: 'point', facing: -1 });
  assert.ok(right.handR[0] > 0 && left.handR[0] < 0);
  assert.ok(Math.abs(right.handR[0] + left.handR[0]) < 1e-6);
});

test('a line is drawn on by length, and a long line can wobble', () => {
  const line = [[0, 0], [100, 0], [100, 100]];
  assert.deepEqual(partial(line, 0.5), [[0, 0], [100, 0]]);
  assert.deepEqual(partial(line, 0.75).at(-1), [100, 50]);
  assert.equal(partial(line, 1), line);
  assert.ok(resample([[0, 0], [400, 0]], 40).length >= 10);
});

test('people, a crowd, a bubble, icons and marks render without pre-render failures', async () => {
  const result = await prerenderChecks(fixturePath('stickfigure'), { raster: 'software' });
  assert.equal(result.status, 'pass', JSON.stringify(result.items?.filter((i) => i.status === 'fail'), null, 1));
});

test('a frame is the same on every load, and each transition changes the picture', async (t) => {
  const hashes = [];
  for (let i = 0; i < 2; i++) {
    const open = await openFilm(fixturePath('stickfigure'));
    t.after(() => open.close());
    const at = async (time) => {
      await open.page.evaluate((s) => {
        window.__scenedesk.setTime(s * 1000);
        window.film.render(s);
      }, time);
      return sha256(await open.page.screenshot({ type: 'png' }));
    };
    // before, inside and after each transition: wipe 6, slide 9, iris 12, zoom-through 14 (1 s each)
    hashes.push([await at(5.9), await at(6.4), await at(7.5), await at(9.4), await at(12.4), await at(14.4)]);
  }
  assert.deepEqual(hashes[0], hashes[1]);
  assert.equal(new Set(hashes[0]).size, hashes[0].length, 'six different pictures');
});
