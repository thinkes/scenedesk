// Task 23b: the phase-1 presets — transitions, camera moves, light, atmosphere and shot recipes.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { cameraAt } from '../engine/runtime/camera.js';
import { BUDGET, COUNTS } from '../engine/runtime/atmosphere.js';
import { presetContext } from '../engine/runtime/library.js';
import { checkLightKey } from '../engine/runtime/light.js';
import { validateKeys } from '../engine/runtime/tracks.js';
import { prerenderChecks } from '../engine/render/prerender.mjs';
import { placeFoley } from '../audio/foley.mjs';
import { libRoot } from '../lib/home.mjs';
import { allEntries, applyEntry, resolveItem } from '../lib/library.mjs';
import { fixturePath, openFilm } from './helpers/page.mjs';

const repo = [{ name: 'repo', dir: join(libRoot(), 'library') }];
const entries = allEntries(repo);
const of = (kind, style = 'ink-wash') => entries.filter((e) => e.item.kind === kind && e.item.styles.includes(style));
const SIZE = { w: 1920, h: 1080 };
const ctx = (dur = 6) => presetContext({ from: 0, to: dur, dur, size: SIZE, subject: { x: 1300, y: 640 } });
const timeline = { duration: 30, lines: [] };

test('the ink-wash set: 11 transitions, 13 camera moves, 11 lights, 6 atmospheres, 25 recipes (12 of them for every genre)', () => {
  assert.deepEqual(['transition', 'camera', 'light', 'atmosphere', 'recipe'].map((k) => of(k).length), [11, 13, 11, 6, 25]);
  for (const e of entries) assert.ok(e.item.purpose.length > 20 && e.item.avoid.length > 10, `${e.item.id} says what it is for and when not to use it`);
});

test('the stick-figure set: 7 transitions, 13 camera moves, 9 lights, 4 atmospheres, 23 recipes, each shared item valid in it', () => {
  assert.deepEqual(['transition', 'camera', 'light', 'atmosphere', 'recipe'].map((k) => of(k, 'stick-figure').length), [7, 13, 9, 4, 23]);
});

test('the sketchnote set: 7 transitions, 14 camera moves, 7 lights, no weather, 23 recipes, each shared item valid in it', () => {
  assert.deepEqual(['transition', 'camera', 'light', 'atmosphere', 'recipe'].map((k) => of(k, 'sketchnote').length), [7, 14, 7, 0, 23]);
});

test('every sketchnote preset’s default renders pass the pre-render checks', async () => {
  const result = await prerenderChecks(fixturePath('presets-sketch'), { raster: 'software' });
  assert.equal(result.status, 'pass', JSON.stringify(result.items?.filter((i) => i.status === 'fail'), null, 1));
});

test('the archive set: 7 transitions, 13 camera moves, 7 lights, 1 atmosphere, 23 recipes, each shared item valid in it', () => {
  assert.deepEqual(['transition', 'camera', 'light', 'atmosphere', 'recipe'].map((k) => of(k, 'archive').length), [7, 13, 7, 1, 23]);
});

test('every archive preset’s default renders pass the pre-render checks', async () => {
  const result = await prerenderChecks(fixturePath('presets-archive'), { raster: 'software' });
  assert.equal(result.status, 'pass', JSON.stringify(result.items?.filter((i) => i.status === 'fail'), null, 1));
});

test('the coloured-pencil set: 7 transitions, 13 camera moves, 7 lights, 5 atmospheres, 24 recipes, each shared item valid in it', () => {
  assert.deepEqual(['transition', 'camera', 'light', 'atmosphere', 'recipe'].map((k) => of(k, 'coloured-pencil').length), [7, 13, 7, 5, 24]);
});

test('every coloured-pencil preset’s default renders pass the pre-render checks', async () => {
  const result = await prerenderChecks(fixturePath('presets-pencil'), { raster: 'software' });
  assert.equal(result.status, 'pass', JSON.stringify(result.items?.filter((i) => i.status === 'fail'), null, 1));
});

test('the cutaway set: 6 transitions, 13 camera moves, 7 lights, 1 atmosphere, 23 recipes, each shared item valid in it', () => {
  assert.deepEqual(['transition', 'camera', 'light', 'atmosphere', 'recipe'].map((k) => of(k, 'cutaway').length), [6, 13, 7, 1, 23]);
});

test('every cutaway preset’s default renders pass the pre-render checks', async () => {
  const result = await prerenderChecks(fixturePath('presets-cutaway'), { raster: 'software' });
  assert.equal(result.status, 'pass', JSON.stringify(result.items?.filter((i) => i.status === 'fail'), null, 1));
});

test('every stick-figure preset’s default renders pass the pre-render checks', async () => {
  const result = await prerenderChecks(fixturePath('presets-stick'), { raster: 'software' });
  assert.equal(result.status, 'pass', JSON.stringify(result.items?.filter((i) => i.status === 'fail'), null, 1));
});

test('every preset’s default renders pass the pre-render checks', async () => {
  const result = await prerenderChecks(fixturePath('presets'), { raster: 'software' });
  assert.equal(result.status, 'pass', JSON.stringify(result.items?.filter((i) => i.status === 'fail'), null, 1));
});

test('camera presets keep pans within the pan-speed rule at their defaults', async () => {
  const breaches = [];
  for (const e of entries.filter((x) => x.item.kind === 'camera')) {
    for (const dur of [3, 6, 10]) {
      const keys = await applyEntry(e, {}, ctx(dur));
      validateKeys(keys, 'camera', e.item.id, timeline);
      let prev = null;
      for (let f = 0; f <= dur * 24; f++) {
        const t = f / 24;
        const cam = cameraAt(keys, t, timeline, e.item.id);
        const sx = cam.x / (1 - cam.push);
        const sy = cam.y / (1 - cam.push);
        if (prev && !cam.follow) {
          const speed = Math.hypot(sx - prev[0], sy - prev[1]) * 24;
          if (speed > SIZE.w / 7 + 1e-6) breaches.push(`${e.item.id} (${dur} s) at ${t.toFixed(2)} s: ${speed.toFixed(0)} px/s`);
        }
        prev = [sx, sy];
      }
    }
  }
  assert.deepEqual(breaches, []);
});

test('light presets give valid keys, each with a reason', async () => {
  for (const e of of('light')) {
    const keys = await applyEntry(e, {}, ctx());
    keys.forEach((k, i) => checkLightKey(k, `${e.item.id}[${i}]`));
    validateKeys(keys, 'light', e.item.id, timeline);
  }
});

test('each recipe resolves its parts and gives a shot plan with reasons', async () => {
  for (const e of of('recipe')) {
    for (const id of e.item.uses) resolveItem(id, repo);
    const plan = await applyEntry(e, {}, ctx(8));
    assert.ok(plan.why, `${e.item.id} says why`);
    assert.ok(Array.isArray(plan.shots) && plan.shots.length > 0, e.item.id);
    for (const shot of plan.shots) {
      assert.ok(shot.why && shot.size && shot.angle, `${e.item.id}/${shot.part} has a size, an angle and a why`);
      for (const track of ['camera', 'light', 'time']) if (shot[track]) validateKeys(shot[track], track, `${e.item.id}/${shot.part}`, timeline);
    }
  }
});

test('atmosphere presets keep their particle budgets, and each names a bed', async () => {
  for (const e of of('atmosphere')) {
    assert.match(e.item.bed, /^synth:/);
    const specs = await applyEntry(e, {}, ctx());
    const total = specs.reduce((n, s) => n + COUNTS[s.kind] * Math.max(...s.keys.map((k) => k.density ?? 1)), 0);
    assert.ok(total <= BUDGET, `${e.item.id}: ${total} particles`);
  }
});

// the dark share of a frame, or of one column
async function darkShare(page, t, column) {
  return page.evaluate(({ time, x }) => {
    window.__scenedesk.setTime(time * 1000);
    window.film.render(time);
    const src = document.querySelector('canvas');
    const c = document.createElement('canvas');
    c.width = src.width;
    c.height = src.height;
    const g = c.getContext('2d');
    g.drawImage(src, 0, 0);
    const d = x === undefined ? g.getImageData(0, 0, c.width, c.height).data : g.getImageData(x, 0, 1, c.height).data;
    let dark = 0;
    for (let i = 0; i < d.length; i += 4) if ((0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255 < 0.3) dark++;
    return dark / (d.length / 4);
  }, { time: t, x: column });
}

test('new transition masks run from 0 to 1 and never decrease', async () => {
  for (const kind of ['ink-drip', 'mist-dissolve', 'brush-sweep']) {
    const film = await openFilm(fixturePath('inkwash'), { query: `?variant=bloom&kind=${kind}` });
    const cover = [];
    for (const p of [0, 0.3, 0.6, 1]) cover.push(await darkShare(film.page, 3 + Math.min(p, 0.999) * 1.2));
    await film.close();
    assert.ok(cover[0] < 0.01 && cover[3] > 0.98, `${kind}: ${cover}`);
    for (let i = 1; i < cover.length; i++) assert.ok(cover[i] >= cover[i - 1] - 1e-3, `${kind} is monotone: ${cover}`);
  }
});

test('the foreground pass covers the frame at the cut', async () => {
  const film = await openFilm(fixturePath('inkwash'), { query: '?variant=pass&kind=foreground-pass' });
  const cover = await darkShare(film.page, 3 + 0.5 * 1.2, 240);
  await film.close();
  assert.ok(cover >= 0.98, `the seam is ${(cover * 100).toFixed(1)} % covered`);
});

test('the lightning preset counts as one sting', async () => {
  const keys = await applyEntry(resolveItem('lightning', repo), {}, ctx());
  const events = keys.filter((k) => k.flash).map((k) => ({ t: k.at, type: 'lightning' }));
  const placed = placeFoley(events, { lightning: { sound: 'synth:thunder', layer: 'sting', minSpacing: 2 } }, { takes: () => [{ peak: 0.2 }], stings: { perFilm: 2 } });
  assert.equal(placed.filter((p) => p.layer === 'sting').length, 1);
});
