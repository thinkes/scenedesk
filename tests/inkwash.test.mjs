// Tasks 20–22: the ink-wash style. Determinism, ink absorption, depth, the light pass, transitions, the seal's cue.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sha256 } from '../lib/hash.mjs';
import { fixturePath, openFilm } from './helpers/page.mjs';

const DIR = fixturePath('inkwash');

async function open(query) {
  return openFilm(DIR, { query: `?${new URLSearchParams(query)}` });
}

// Render t and measure the frame (or a region of it) from the page's own canvas.
function measure(page, t, region) {
  return page.evaluate(({ t: time, region: r }) => {
    window.__scenedesk.setTime(time * 1000);
    window.film.render(time);
    const src = document.querySelector('canvas');
    const c = document.createElement('canvas');
    c.width = src.width;
    c.height = src.height;
    const ctx = c.getContext('2d');
    ctx.drawImage(src, 0, 0);
    const { x = 0, y = 0, w = src.width, h = src.height } = r ?? {};
    const d = ctx.getImageData(x, y, w, h).data;
    let sum = 0;
    let sq = 0;
    let red = 0;
    let blue = 0;
    let dark = 0;
    const n = d.length / 4;
    const row = new Float64Array(w);
    for (let i = 0; i < d.length; i += 4) {
      const l = (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
      sum += l;
      sq += l * l;
      red += d[i];
      blue += d[i + 2];
      if (l < 0.3) dark++;
      row[(i / 4) % w] += l;
    }
    const mean = sum / n;
    return { luma: mean, std: Math.sqrt(Math.max(0, sq / n - mean * mean)), rb: red / blue, dark: dark / n, row: Array.from(row) };
  }, { t, region });
}

const hashAt = async (page, t) => {
  await page.evaluate((time) => {
    window.__scenedesk.setTime(time * 1000);
    window.film.render(time);
  }, t);
  return sha256(await page.screenshot({ type: 'png' }));
};

test('a frame is the same on every page load', async (t) => {
  const a = await open({ variant: 'half' });
  const b = await open({ variant: 'half' });
  t.after(async () => {
    await a.close();
    await b.close();
  });
  assert.equal(await hashAt(a.page, 1.5), await hashAt(b.page, 1.5));
});

test('a 50 % ink layer darkens the paper into the expected band; the same ink far away is paler', async (t) => {
  const half = await open({ variant: 'half' });
  const far = await open({ variant: 'far' });
  const blank = await open({ variant: 'blank' });
  t.after(async () => {
    await half.close();
    await far.close();
    await blank.close();
  });
  const h = await measure(half.page, 1);
  const f = await measure(far.page, 1);
  const paper = await measure(blank.page, 1);
  assert.ok(h.luma >= 0.4 && h.luma <= 0.55, `50 % ink: ${h.luma}`);
  assert.ok(f.luma > h.luma + 0.05, `far ${f.luma} vs near ${h.luma}`);
  assert.ok(paper.luma > 0.85, `paper ${paper.luma}`);
});

test('relief shows the paper and follows the light; warmth tilts red against blue', async (t) => {
  const pages = {};
  const variants = {
    flat: { relief: 0 }, relief: { relief: 0.6 }, dir: { relief: 0.6, dir: 30 },
    warm: { relief: 0, warmth: 1 }, cool: { relief: 0, warmth: -1 },
  };
  for (const [name, light] of Object.entries(variants)) pages[name] = await open({ variant: 'blank', light: JSON.stringify(light) });
  t.after(async () => Promise.all(Object.values(pages).map((p) => p.close())));
  const flat = await measure(pages.flat.page, 1);
  const relief = await measure(pages.relief.page, 1);
  assert.ok(relief.std > flat.std, `relief std ${relief.std} vs flat ${flat.std}`);
  assert.notEqual(await hashAt(pages.relief.page, 1), await hashAt(pages.dir.page, 1));
  const [warm, cool] = [await measure(pages.warm.page, 1), await measure(pages.cool.page, 1)];
  assert.ok(warm.rb > flat.rb && flat.rb > cool.rb, `R/B warm ${warm.rb}, neutral ${flat.rb}, cool ${cool.rb}`);
});

test('a pool brightens its centre more than its edge; the vignette darkens only the corners', async (t) => {
  const pool = await open({ variant: 'blank', light: JSON.stringify({ relief: 0, exposure: -1, pools: [{ x: 240, y: 135, r: 60, gain: 1 }] }) });
  const vig = await open({ variant: 'blank', light: JSON.stringify({ relief: 0, vignette: 0.5 }) });
  const flat = await open({ variant: 'blank', light: JSON.stringify({ relief: 0 }) });
  t.after(async () => Promise.all([pool, vig, flat].map((p) => p.close())));
  const centre = await measure(pool.page, 1, { x: 225, y: 120, w: 30, h: 30 });
  const edge = await measure(pool.page, 1, { x: 0, y: 120, w: 30, h: 30 });
  assert.ok(centre.luma > edge.luma + 0.15, `pool centre ${centre.luma} vs edge ${edge.luma}`);
  const corner = { x: 0, y: 0, w: 24, h: 24 };
  const middle = { x: 225, y: 120, w: 30, h: 30 };
  assert.ok((await measure(vig.page, 1, corner)).luma < (await measure(flat.page, 1, corner)).luma - 0.05);
  assert.ok(Math.abs((await measure(vig.page, 1, middle)).luma - (await measure(flat.page, 1, middle)).luma) < 0.002);
});

test('a camera pan of 120 px moves the paper 120 px', async (t) => {
  const pan = await open({ variant: 'pan', light: JSON.stringify({ relief: 0.6 }) });
  t.after(() => pan.close());
  const band = { x: 0, y: 60, w: 480, h: 150 };
  const a = (await measure(pan.page, 0, band)).row;
  const b = (await measure(pan.page, 2.5, band)).row;
  let best = 0;
  let bestErr = Infinity;
  for (let s = 0; s <= 200; s++) {
    let err = 0;
    for (let x = 0; x + s < a.length; x++) err += Math.abs(a[x + s] - b[x]);
    err /= a.length - s;
    if (err < bestErr) {
      bestErr = err;
      best = s;
    }
  }
  assert.ok(Math.abs(best - 120) <= 1, `paper moved ${best} px`);
});

test('ink-bloom: nothing at its start, everything at its end, and it only grows', async (t) => {
  const bloom = await open({ variant: 'bloom', kind: 'ink-bloom' });
  t.after(() => bloom.close());
  const cover = [];
  for (const p of [0, 0.3, 0.6, 0.999]) cover.push((await measure(bloom.page, 3 + p * 1.2)).dark);
  assert.ok(cover[0] < 0.01, `start ${cover[0]}`);
  assert.ok(cover[3] > 0.98, `end ${cover[3]}`);
  for (let i = 1; i < cover.length; i++) assert.ok(cover[i] >= cover[i - 1], `monotone: ${cover}`);
});

test('every transition kind draws, and ends on the incoming shot', async (t) => {
  for (const kind of ['paper-fade', 'scroll', 'ink-drip', 'mist-dissolve', 'brush-sweep', 'match-cut', 'zoom-through', 'foreground-pass']) {
    const film = await open({ variant: 'bloom', kind });
    const before = await measure(film.page, 2.9);
    const after = await measure(film.page, 4.3);
    await film.close();
    assert.ok(before.dark < 0.01 && after.dark > 0.98, `${kind}: ${before.dark} → ${after.dark}`);
    assert.deepEqual(film.errors, [], kind);
  }
});

test('vertical writing is a column, and its write reveal runs down it', async (t) => {
  const column = await open({ variant: 'column' });
  t.after(() => column.close());
  const { page } = column;
  const [entry] = await page.evaluate(() => window.film.texts(2.5));
  assert.equal(entry.text, '焉\n知\n非\n福');
  assert.ok(entry.box.h > entry.box.w * 2.5, `a column is tall: ${JSON.stringify(entry.box)}`);
  const top = { x: Math.round(entry.box.x), y: Math.round(entry.box.y), w: Math.round(entry.box.w), h: Math.round(entry.box.h / 4) };
  const bottom = { ...top, y: Math.round(entry.box.y + entry.box.h * 0.75) };
  const half = { top: await measure(page, 1.5, top), bottom: await measure(page, 1.5, bottom) };
  const whole = await measure(page, 2.5, bottom);
  assert.ok(half.top.luma < half.bottom.luma - 0.02, `half written: the top has ink, the bottom not yet (${half.top.luma}, ${half.bottom.luma})`);
  assert.ok(whole.luma < half.bottom.luma - 0.02, `then the bottom is written too (${whole.luma})`);
});

test('the seal emits its cue when it touches the paper', async (t) => {
  const seal = await open({ variant: 'seal' });
  t.after(() => seal.close());
  const events = await seal.page.evaluate(() => window.film.events());
  const cues = events.filter((e) => e.type === 'seal');
  assert.equal(cues.length, 1);
  assert.ok(Math.abs(cues[0].t - 2.0) < 0.02, `seal at ${cues[0].t}`);
  assert.ok((await measure(seal.page, 2.6, { x: 210, y: 105, w: 60, h: 60 })).rb > 1.3, 'the stamp is red');
});
