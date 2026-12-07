// Task 5: the page runtime — virtual clock, keyed random, canvas factory, anchors, defineFilm.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveAnchor } from '../engine/runtime/anchors.js';
import { rand, randSeeded } from '../engine/runtime/random.js';
import { readJson } from './helpers/index.mjs';
import { copyFixture, fixturePath, openFilm } from './helpers/page.mjs';

const tl = readJson(fixturePath('basic'), 'timeline.json');
const tlZh = {
  duration: 10,
  lines: [
    {
      id: 'l03',
      text: '他的马跑了。',
      start: 6.5,
      end: 8.2,
      words: [
        { text: '他', start: 6.5, end: 6.7 },
        { text: '的', start: 6.7, end: 6.85 },
        { text: '马', start: 7.1, end: 7.35 },
        { text: '跑', start: 7.35, end: 7.6 },
        { text: '了', start: 7.6, end: 8.2 },
      ],
    },
  ],
};

test('anchors resolve lines, words, edges, offsets and CJK runs', () => {
  assert.equal(resolveAnchor('l02', tl), 3.35);
  assert.equal(resolveAnchor('l02@horse.end+0.2', tl), 4.3);
  assert.equal(resolveAnchor('l01@horse', tl), 2.45);
  assert.equal(resolveAnchor('l02.end-0.5', tl), 5.1);
  assert.equal(resolveAnchor('film.end', tl), 9);
  assert.equal(resolveAnchor('l03@马', tlZh), 7.1);
  assert.equal(resolveAnchor('l03@马跑.end', tlZh), 7.6);
  assert.equal(resolveAnchor('l02@HORSE', tl), 3.9);
  assert.throws(() => resolveAnchor('l09', tl), /no line 'l09'/);
  assert.throws(() => resolveAnchor('l02@cat', tl), /no word 'cat'/);
});

test('rand is stable, differs by key and by seed', () => {
  assert.equal(rand('s01', 3), rand('s01', 3));
  assert.notEqual(rand('s01', 3), rand('s01', 4));
  assert.notEqual(randSeeded(1, 'a'), randSeeded(2, 'a'));
  assert.equal(randSeeded(7, '马', 1), randSeeded(7, '马', 1));
  const values = Array.from({ length: 2000 }, (_, i) => rand('spread', i));
  const mean = values.reduce((a, b) => a + b) / values.length;
  assert.ok(Math.abs(mean - 0.5) < 0.03 && values.every((v) => v >= 0 && v < 1));
});

test('the page runtime: same keyed random as Node, clock, Math.random rules, canvases, frame 0', async (t) => {
  const d = copyFixture('basic');
  const film = await openFilm(d, { seed: 7 });
  t.after(() => film.close());
  const { page } = film;

  await t.test('keyed random matches Node', async () => {
    const inPage = await page.evaluate(async () => (await import('/@scenedesk/engine/runtime/random.js')).rand('s01', 3));
    assert.equal(inPage, randSeeded(7, 's01', 3));
  });

  await t.test('the clock follows render time', async () => {
    const probe = await page.evaluate(() => {
      window.__scenedesk.setTime(2500);
      return { perf: performance.now(), date: Date.now(), made: new Date().getTime() };
    });
    assert.deepEqual(probe, { perf: 2500, date: Date.UTC(2026, 0, 1) + 2500, made: Date.UTC(2026, 0, 1) + 2500 });
  });

  await t.test('requestAnimationFrame waits for setTime', async () => {
    const ran = await page.evaluate(() => {
      let at = null;
      requestAnimationFrame((ms) => {
        at = ms;
      });
      const before = at;
      window.__scenedesk.setTime(1000);
      return [before, at];
    });
    assert.deepEqual(ran, [null, 1000]);
  });

  await t.test('frame 0 is drawn on ready without a render call', async () => {
    const stats = await page.evaluate(() => {
      const c = document.querySelector('canvas');
      const ctx = c.getContext('2d');
      const { data } = ctx.getImageData(0, 0, c.width, c.height);
      let sum = 0;
      let sq = 0;
      const n = data.length / 4;
      for (let i = 0; i < data.length; i += 4) {
        const v = data[i];
        sum += v;
        sq += v * v;
      }
      const mean = sum / n;
      return { std: Math.sqrt(sq / n - mean * mean) };
    });
    assert.ok(stats.std > 0);
  });

  await t.test('2D canvases are CPU-backed in software mode', async () => {
    const attr = await page.evaluate(async () => {
      const { makeCanvas } = await import('/@scenedesk/engine/runtime/canvas.js');
      return makeCanvas(4, 4).ctx.getContextAttributes().willReadFrequently;
    });
    assert.equal(attr, true);
  });

  await t.test('the film reports its shots, duration and size', async () => {
    const info = await page.evaluate(() => ({ duration: film.duration, fps: film.fps, size: film.size, shots: film.shots.map((s) => [s.id, s.start, s.end, s.size]) }));
    assert.deepEqual(info, { duration: 9, fps: 24, size: { w: 1920, h: 1080 }, shots: [['s01', 0, 3.35, 'wide'], ['s02', 3.35, 9, 'medium']] });
  });

  await t.test('render is repeatable', async () => {
    const shot = async (time) => {
      await page.evaluate((s) => film.render(s), time);
      return page.screenshot({ type: 'png' });
    };
    const a = await shot(1.5);
    await shot(6);
    const b = await shot(1.5);
    assert.ok(a.equals(b));
  });

  await t.test('texts(t) lists the text drawn at t with its box', async () => {
    const texts = await page.evaluate(() => film.texts(1.0));
    assert.equal(texts.length, 1);
    assert.equal(texts[0].id, 's01-title');
    assert.ok(texts[0].box.w > 100 && texts[0].box.h > 20);
  });

  await t.test('events() reports the stroke when it starts', async () => {
    const events = await page.evaluate(() => film.events());
    const brush = events.filter((e) => e.type === 'brush');
    assert.equal(brush.length, 1);
    assert.ok(brush[0].t >= 0 && brush[0].t < 0.05, `brush at ${brush[0].t}`);
  });
});

test('Math.random inside render is counted; while loading it is seeded', async () => {
  const d = copyFixture('basic');
  const bad = await openFilm(d, { query: '?variant=random' });
  const counted = await bad.page.evaluate(() => {
    const before = window.__scenedesk.randomInRender;
    film.render(1.0);
    return window.__scenedesk.randomInRender - before;
  });
  await bad.close();
  assert.equal(counted, 1);

  const load = async (seed) => {
    const f = await openFilm(d, { seed, query: '?variant=loadrandom' });
    const v = await f.page.evaluate(() => window.__loadRandom);
    await f.close();
    return v;
  };
  assert.equal(await load(7), await load(7));
  assert.notEqual(await load(7), await load(8));
});
