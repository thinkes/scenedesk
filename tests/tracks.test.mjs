// Task 5a: camera, light and time keys, shot sizes and angles, transition meanings, inspect.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveAnchor } from '../engine/runtime/anchors.js';
import { cameraAt, project } from '../engine/runtime/camera.js';
import { lightAt } from '../engine/runtime/light.js';
import { clockToFilm, shotClock } from '../engine/runtime/time.js';
import { ease, evalKeys, validateKeys } from '../engine/runtime/tracks.js';
import { readJson } from './helpers/index.mjs';
import { copyFixture, fixturePath, openFilm } from './helpers/page.mjs';
import { needs } from './helpers/needs.mjs';

const tl = readJson(fixturePath('basic'), 'timeline.json');
const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;
const s1 = { id: 's01', start: 0.5, end: 3.35 };

test('project: a pan moves z = 2 half as far; a push enlarges near layers more', () => {
  const a = project(1, { x: 120, y: 0, push: 0 });
  const b = project(2, { x: 120, y: 0, push: 0 });
  assert.ok(near(a.dx, -120) && near(b.dx, -60) && near(a.scale, 1) && near(b.scale, 1));
  assert.ok(near(project(1, { x: 0, y: 0, push: 0.2 }).scale, 1.25));
  assert.ok(near(project(3, { x: 0, y: 0, push: 0.2 }).scale, 3 / 2.8));
  assert.throws(() => project(0.5, { x: 0, y: 0, push: 0.5 }));
});

test('keys hold, then move', () => {
  const keys = [{ at: 'l01', x: 0 }, { at: 'l01@horse', x: 0 }, { at: 'l01.end', x: 640, why: 'follow the horse to the border' }];
  assert.equal(evalKeys(keys, resolveAnchor('l01@horse', tl) - 0.1, tl).x, 0);
  assert.equal(evalKeys(keys, resolveAnchor('l01.end', tl), tl).x, 640);
  const mid = evalKeys(keys, (resolveAnchor('l01@horse', tl) + resolveAnchor('l01.end', tl)) / 2, tl);
  assert.ok(mid.x > 0 && mid.x < 640 && mid._moving);
});

test('a move without a reason is an error naming the shot and the anchor', () =>
  assert.throws(() => validateKeys([{ at: 'l01', x: 0 }, { at: 'l02', x: 300 }], 'camera', 's03'), /s03.*l02.*why/));

test('settle never overshoots and arrives', () => {
  const v = Array.from({ length: 101 }, (_, i) => ease('settle', i / 100));
  assert.ok(v.every((x, i) => x <= 1 && (i === 0 || x >= v[i - 1])));
  assert.ok(near(v[100], 1, 1e-3));
  assert.ok(ease('settle', 0.5) > 0.9); // most of the way early, then settling
});

test('drift is keyed and bounded, and only while the camera holds', () => {
  const keys = [{ at: 'l01', x: 0, drift: { amp: 4, period: 6 } }, { at: 'l03', x: 0 }];
  const xs = Array.from({ length: 200 }, (_, i) => cameraAt(keys, 0.5 + i * 0.03, tl, 's01'));
  assert.deepEqual(xs.map((c) => c.x), Array.from({ length: 200 }, (_, i) => cameraAt(keys, 0.5 + i * 0.03, tl, 's01').x));
  assert.ok(xs.every((c) => Math.abs(c.x) <= 4 && Math.abs(c.y) <= 4));
  assert.ok(xs.some((c) => Math.abs(c.x) > 0.5));
  assert.notEqual(cameraAt(keys, 2, tl, 's01').x, cameraAt(keys, 2, tl, 's02').x);
});

test('a freeze holds the shot clock; half rate halves it; cue times map back to film time', () => {
  const h = resolveAnchor('l01@horse', tl);
  const freeze = [{ at: 'l01', rate: 1 }, { at: 'l01@horse', rate: 0, ease: 'step', why: 'freeze to circle the horse' }];
  assert.ok(near(shotClock(freeze, s1, h + 0.5, tl), shotClock(freeze, s1, h, tl), 1e-3));
  assert.ok(near(shotClock(freeze, s1, h, tl), h - s1.start, 3e-3));
  const half = [{ at: 'l01', rate: 0.5, why: 'slow the falling ink drop' }];
  assert.ok(near(shotClock(half, s1, s1.start + 2, tl), 1, 1e-6));
  assert.ok(near(clockToFilm(half, s1, 1, tl), s1.start + 2, 1e-5));
  const lapse = [{ at: 'l01', rate: 8, why: 'a day passes' }];
  assert.ok(near(shotClock(lapse, s1, s1.start + 1, tl), 8, 1e-6));
});

test('a step to any rate but 0 is refused, naming the shot and the anchor', () =>
  assert.throws(() => validateKeys([{ at: 'l01', rate: 1 }, { at: 'l02', rate: 3, ease: 'step', why: 'rush' }], 'time', 's02'), /s02.*l02.*step/));

test('a rate outside 0 to 8 is refused', () =>
  assert.throws(() => validateKeys([{ at: 'l01', rate: 9, why: 'fast' }], 'time', 's02'), /0 \(a freeze\) to 8/));

test('lightning flashes once and returns to the light before it', () => {
  const keys = [{ at: 'l01', exposure: 0 }, { at: 'l02', flash: { gain: 1.5, dur: 0.1 }, why: 'the storm breaks' }];
  const t0 = resolveAnchor('l02', tl);
  assert.equal(lightAt(keys, t0 - 0.1, tl, 's1').flash, 0);
  assert.ok(lightAt(keys, t0 + 0.05, tl, 's1').flash > 1.4);
  assert.equal(lightAt(keys, t0 + 0.5, tl, 's1').flash, 0);
});

test('the film-language contract in the page', { skip: needs('browser') }, async (t) => {
  await t.test('ready rejects a meaning the style does not allow, naming the shot', async () =>
    assert.match(await openFilm(copyFixture('language'), { query: '?variant=bad-means', expectError: true }), /s05.*ink-bloom.*contrast/));

  await t.test('ready rejects a shot without an angle, naming it', async () =>
    assert.match(await openFilm(copyFixture('language'), { query: '?variant=no-angle', expectError: true }), /s04.*angle/));

  await t.test('ready rejects a cut whose meaning is not one of the meanings, naming the shot', async () =>
    assert.match(await openFilm(copyFixture('language'), { query: '?variant=bad-cut', expectError: true }), /s04.*cut.*means/));

  const film = await openFilm(copyFixture('language'));
  t.after(() => film.close());

  await t.test('a hard cut keeps what it means for the checks, and draws nothing', async () => {
    const shots = await film.page.evaluate(() => film.shots.map((s) => ({ id: s.id, transition: s.transition, cut: s.cut })));
    const s04 = shots.find((s) => s.id === 's04');
    assert.equal(s04.transition, null);
    assert.deepEqual(s04.cut, { means: 'contrast', why: 'the empty road close up, against the wide one' });
    assert.equal(shots.find((s) => s.id === 's02').cut, null);
  });

  await t.test('inspect records asset boxes and depth', async () => {
    const info = await film.page.evaluate(() => film.inspect(1.0));
    assert.deepEqual(info.assets.map((a) => [a.name, a.z]), [['hill', 3], ['old-man', 1]]);
    assert.equal(info.size, 'wide');
    assert.equal(info.angle, 'eye');
  });

  await t.test('the camera pans the subject plane twice as far as a layer at z = 2', async () => {
    const at = (time) => film.page.evaluate((s) => film.inspect(s), time);
    const end = resolveAnchor('l01.end', tl) - 0.001;
    const a = await at(1.0);
    const b = await at(end);
    const shift = (name) => b.assets.find((x) => x.name === name).box.x - a.assets.find((x) => x.name === name).box.x;
    assert.ok(Math.abs(shift('old-man') + 120) < 1.5, `subject plane moved ${shift('old-man')}`);
    assert.ok(Math.abs(shift('hill') + 40) < 1.5, `z=3 moved ${shift('hill')}`);
  });

  await t.test('both shots draw only inside the transition window', async () => {
    const start = resolveAnchor('l02', tl);
    const drawn = await film.page.evaluate((s) => [s - 0.1, s + 0.3, s + 0.7].map((time) => film.texts(time).map((x) => x.id)), start);
    assert.deepEqual(drawn, [['s02-label'], ['s02-label', 's03-label'], ['s03-label']]);
  });

  await t.test('a freeze holds the shot clock in the page', async () => {
    const h = resolveAnchor('l02@horse', tl);
    const clocks = await film.page.evaluate((s) => [film.inspect(s + 0.1).clock, film.inspect(s + 0.15).clock], h);
    assert.ok(Math.abs(clocks[0] - clocks[1]) < 1e-3);
  });

  await t.test('events() lists the transition', async () => {
    const events = await film.page.evaluate(() => film.events());
    assert.deepEqual(events.filter((e) => e.type.startsWith('transition:')).map((e) => [e.type, e.shot]), [['transition:ink-bloom', 's03'], ['transition:ink-bloom', 's05']]);
  });
});
