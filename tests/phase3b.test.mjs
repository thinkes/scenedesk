// Phase 3B: cinematic post-processing (grade.js) and the kinetic-type commercial style:
// every helper draws cleanly, passes pre-render checks (contrast, reading, camera, framing, transitions, flashes),
// each transition changes the frame, and every frame is deterministic across loads.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { test } from 'node:test';
import { prerenderChecks } from '../engine/render/prerender.mjs';
import { GRADE_PRESETS } from '../engine/runtime/grade.js';
import { newFilm } from '../lib/film.mjs';
import { sha256 } from '../lib/hash.mjs';
import { libRoot } from '../lib/home.mjs';
import { tmpDir } from './helpers/index.mjs';
import { openFilm } from './helpers/page.mjs';

function makeTimeline(dur) {
  return {
    version: 1,
    duration: dur,
    gaps: { lead: 0.2, line: 0.2, chapter: 0.4, tail: 0.4 },
    lines: [
      { id: 'l01', chapter: 'c1', text: 'First beat.', start: 0.2, end: 2.6, words: [{ text: 'First', start: 0.2, end: 1.2 }, { text: 'beat', start: 1.2, end: 2.6 }] },
      { id: 'l02', chapter: 'c2', text: 'Second beat.', start: 3.0, end: 5.6, words: [{ text: 'Second', start: 3.0, end: 4.2 }, { text: 'beat', start: 4.2, end: 5.6 }] },
      { id: 'l03', chapter: 'c3', text: 'Final beat.', start: 6.0, end: 8.6, words: [{ text: 'Final', start: 6.0, end: 7.2 }, { text: 'beat', start: 7.2, end: 8.6 }] },
    ],
    marks: [],
  };
}

async function scaffold(slug, filmJs, shots) {
  const dir = join(tmpDir(`p3b-${slug}`), slug);
  await newFilm(dir, { style: slug, lang: 'en' });
  writeFileSync(join(dir, 'timeline.json'), JSON.stringify(makeTimeline(9.0), null, 2));
  writeFileSync(join(dir, 'film.js'), filmJs);
  mkdirSync(join(dir, 'shots'), { recursive: true });
  for (const [name, code] of Object.entries(shots)) writeFileSync(join(dir, 'shots', name), code);
  return dir;
}

test('grade presets are defined for cinematic post-processing', () => {
  for (const key of ['neon-hk', 'golden-hour', 'blue-hour', 'editorial-35mm', 'bleach-bypass', 'noir']) {
    assert.ok(GRADE_PRESETS[key], key);
  }
});

test('kinetic-type renders deterministically and passes all pre-render checks', async (t) => {
  const dir = await scaffold(
    'kinetic-type',
    `import { defineFilm } from '/@scenedesk/engine/runtime/film.js';
import { presetContext, usePreset } from '/@scenedesk/engine/runtime/library.js';
import { kineticType } from '/@scenedesk/styles/kinetic-type/engine/index.js';
const { size } = await (await fetch('/@settings')).json();
const c1 = presetContext({ from: 'film.start', to: 'l02', dur: 3, size });
const c2 = presetContext({ from: 'l02', to: 'l03', dur: 3, size });
const c3 = presetContext({ from: 'l03', to: 'film.end', dur: 3, size });
defineFilm({
  style: kineticType(),
  shots: [
    { id: 's01', from: 'film.start', module: './shots/s01.js', scene: 'hook', size: 'wide', angle: 'eye', camera: await usePreset('camera', 'hold-breathe', { push: 0.015 }, c1), light: await usePreset('light', 'day', {}, c1) },
    { id: 's02', from: 'l02', module: './shots/s02.js', scene: 'proof', size: 'medium', angle: 'eye', transition: await usePreset('transition', 'snap-wipe', { means: 'chapter' }, c2), camera: await usePreset('camera', 'hold-breathe', { push: 0.015 }, c2), light: await usePreset('light', 'day', {}, c2) },
    { id: 's03', from: 'l03', module: './shots/s03.js', scene: 'cta', size: 'wide', angle: 'eye', transition: await usePreset('transition', 'band-split', { means: 'contrast' }, c3), camera: await usePreset('camera', 'hold-breathe', { push: 0.015 }, c3), light: await usePreset('light', 'day', {}, c3) },
  ],
});`,
    {
      's01.js': `export function draw(f) { const k = f.kit; k.headline({ key: 'h1', text: 'ZERO WAIT.', sub: 'SHIP TODAY', x: k.size.w / 2, y: k.size.h * 0.42, accent: 'accent', p: f.between(0.1, 0.7) }); }`,
      's02.js': `export function draw(f) { const k = f.kit; k.counter({ key: 'c1', from: 0, to: 10, suffix: 'x', label: 'FASTER BUILD', x: k.size.w / 2, y: k.size.h * 0.36, p: f.between(0.1, 0.9) }); k.bar({ key: 'b1', x: k.safe.x + k.safe.w * 0.15, y: k.size.h * 0.72, w: k.safe.w * 0.7, value: 0.85, label: 'THROUGHPUT', p: f.between(0.3, 1.0) }); }`,
      's03.js': `export function draw(f) { const k = f.kit; k.cta({ key: 'cta', title: 'BUILD NOW', action: 'START FREE', url: 'SCENEDESK.DEV', p: f.between(0.1, 0.8) }); }`,
    },
  );
  const res = await prerenderChecks(dir, { raster: 'software' });
  assert.equal(res.status, 'pass', JSON.stringify(res.items?.filter((i) => i.status === 'fail'), null, 1));
  const hashes = [];
  for (let i = 0; i < 2; i++) {
    const open = await openFilm(dir);
    t.after(() => open.close());
    const snap = async (tm) => {
      await open.page.evaluate((s) => { window.__scenedesk.setTime(s * 1000); window.film.render(s); }, tm);
      return sha256(await open.page.screenshot({ type: 'png' }));
    };
    hashes.push([await snap(1.5), await snap(3.2), await snap(4.5), await snap(6.25), await snap(7.5)]);
  }
  assert.deepEqual(hashes[0], hashes[1]);
  assert.equal(new Set(hashes[0]).size, 5);
});

test('cinematic-postcard renders curved arc typography & optical transitions deterministically and passes pre-render checks', async (t) => {
  const dir = await scaffold(
    'cinematic-postcard',
    `import { defineFilm } from '/@scenedesk/engine/runtime/film.js';
import { presetContext, usePreset } from '/@scenedesk/engine/runtime/library.js';
import { cinematicPostcard } from '/@scenedesk/styles/cinematic-postcard/engine/index.js';
const { size } = await (await fetch('/@settings')).json();
const c1 = presetContext({ from: 'film.start', to: 'l02', dur: 3, size });
const c2 = presetContext({ from: 'l02', to: 'l03', dur: 3, size });
const c3 = presetContext({ from: 'l03', to: 'film.end', dur: 3, size });
defineFilm({
  style: cinematicPostcard(),
  shots: [
    { id: 's01', from: 'film.start', module: './shots/s01.js', scene: 'dawn', size: 'wide', angle: 'eye', camera: await usePreset('camera', 'hold-breathe', { push: 0.015 }, c1), light: await usePreset('light', 'day', {}, c1) },
    { id: 's02', from: 'l02', module: './shots/s02.js', scene: 'dune', size: 'medium', angle: 'eye', transition: await usePreset('transition', 'light-bloom', { means: 'chapter' }, c2), camera: await usePreset('camera', 'hold-breathe', { push: 0.015 }, c2), light: await usePreset('light', 'day', {}, c2) },
    { id: 's03', from: 'l03', module: './shots/s03.js', scene: 'release', size: 'wide', angle: 'eye', transition: await usePreset('transition', 'horizon-dissolve', { means: 'time' }, c3), camera: await usePreset('camera', 'hold-breathe', { push: 0.015 }, c3), light: await usePreset('light', 'day', {}, c3) },
  ],
});`,
    {
      's01.js': `export function draw(f) { const k = f.kit; k.horizonScene({ mood: 'twilight', p: f.between(0, 3) }); k.arcTitle({ key: 'a1', text: 'Follow', polarity: 'light', p: 1 }); }`,
      's02.js': `export function draw(f) { const k = f.kit; k.horizonScene({ mood: 'dune', p: f.between(0, 3) }); k.arcTitle({ key: 'a2', text: 'further', polarity: 'dark', p: 1 }); }`,
      's03.js': `export function draw(f) { const k = f.kit; k.horizonScene({ mood: 'mirror', p: f.between(0, 3) }); k.horizonWord({ key: 'w1', text: 'Beyond.', polarity: 'dark', p: 1 }); }`,
    },
  );
  const res = await prerenderChecks(dir, { raster: 'software' });
  assert.equal(res.status, 'pass', JSON.stringify(res.items?.filter((i) => i.status === 'fail'), null, 1));
  const hashes = [];
  for (let i = 0; i < 2; i++) {
    const open = await openFilm(dir);
    t.after(() => open.close());
    const snap = async (tm) => {
      await open.page.evaluate((s) => { window.__scenedesk.setTime(s * 1000); window.film.render(s); }, tm);
      return sha256(await open.page.screenshot({ type: 'png' }));
    };
    hashes.push([await snap(1.5), await snap(3.25), await snap(4.5), await snap(6.4), await snap(7.8)]);
  }
  assert.deepEqual(hashes[0], hashes[1]);
  assert.equal(new Set(hashes[0]).size, 5);
});

test('evolution-arena renders 3D cold open, portal-zoom blur & synchronous lanes deterministically and passes pre-render checks', async (t) => {
  const dir = await scaffold(
    'evolution-arena',
    `import { defineFilm } from '/@scenedesk/engine/runtime/film.js';
import { presetContext, usePreset } from '/@scenedesk/engine/runtime/library.js';
import { evolutionArena } from '/@scenedesk/styles/evolution-arena/engine/index.js';
const { size } = await (await fetch('/@settings')).json();
const c1 = presetContext({ from: 'film.start', to: 'l02', dur: 3, size });
const c2 = presetContext({ from: 'l02', to: 'film.end', dur: 6, size });
defineFilm({
  style: evolutionArena(),
  shots: [
    { id: 's01', from: 'film.start', to: 'l02', module: './shots/s01.js', scene: 'open', size: 'wide', angle: 'eye', camera: await usePreset('camera', 'hold-breathe', { push: 0.01 }, c1), light: await usePreset('light', 'day', {}, c1) },
    { id: 's02', from: 'l02', to: 'film.end', module: './shots/s02.js', scene: 'arena', size: 'wide', angle: 'eye', transition: await usePreset('transition', 'portal-zoom', { dur: 0.65, means: 'scale' }, c2), camera: await usePreset('camera', 'hold-breathe', { push: 0.008 }, c2), light: await usePreset('light', 'day', {}, c2) },
  ],
});`,
    {
      's01.js': `export function draw(f) { f.kit.coldOpen3D({ t: f.t, p: f.p, titleTop: 'Test Arena', titleAccent: '3 Factions', subtitle: 'Side by side', factions: [{ label: 'Alpha', color: '#2dd4bf' }, { label: 'Beta', color: '#fb923c' }], drawPreview(ctx, box) { ctx.strokeStyle = '#2dd4bf'; ctx.strokeRect(box.x + 20, box.y + 20, box.w - 40, box.h - 40); } }); }`,
      's02.js': `const LANES = [{ name: 'Alpha', color: '#2dd4bf', generations: [{ version: 'v1.0', date: '2024' }, { version: 'v2.0', date: '2026' }] }, { name: 'Beta', color: '#fb923c', generations: [{ version: 'v1.0', date: '2024' }, { version: 'v2.0', date: '2026' }] }]; export function draw(f) { const g = f.lt < 3 ? 0 : 1; const sp = g === 0 ? 1 : Math.min(1, (f.lt - 3) / 0.7); f.kit.timelineBar({ title: 'Arena Test', startLabel: '2024', endLabel: '2026', total: 2, active: g }); f.kit.arenaLanes({ t: f.t, lanes: LANES, genIndex: g, prevGenIndex: 0, stepP: sp, drawLane(ctx, box, { lane }) { ctx.fillStyle = lane.color; ctx.fillRect(box.x + 40, box.y + 40, 80, 80); } }); }`,
    },
  );
  const res = await prerenderChecks(dir, { raster: 'software' });
  assert.equal(res.status, 'pass', JSON.stringify(res.items?.filter((i) => i.status === 'fail'), null, 1));
  const hashes = [];
  for (let i = 0; i < 2; i++) {
    const open = await openFilm(dir);
    t.after(() => open.close());
    const snap = async (tm) => {
      await open.page.evaluate((s) => { window.__scenedesk.setTime(s * 1000); window.film.render(s); }, tm);
      return sha256(await open.page.screenshot({ type: 'png' }));
    };
    hashes.push([await snap(1.5), await snap(3.25), await snap(4.5), await snap(6.25), await snap(7.8)]);
  }
  assert.deepEqual(hashes[0], hashes[1]);
  assert.equal(new Set(hashes[0]).size, 5);
});

test('data-chronicle renders contrast hook, 60fps PCHIP bar chart race, rank ribbons & data-wipe deterministically and passes pre-render checks', async (t) => {
  const dir = await scaffold(
    'data-chronicle',
    `import { defineFilm } from '/@scenedesk/engine/runtime/film.js';
import { presetContext, usePreset } from '/@scenedesk/engine/runtime/library.js';
import { dataChronicle } from '/@scenedesk/styles/data-chronicle/engine/index.js';
const { size } = await (await fetch('/@settings')).json();
const c1 = presetContext({ from: 'film.start', to: 'l02', dur: 3, size });
const c2 = presetContext({ from: 'l02', to: 'l03', dur: 3, size });
const c3 = presetContext({ from: 'l03', to: 'film.end', dur: 3, size });
defineFilm({
  style: dataChronicle(),
  shots: [
    { id: 's01', from: 'film.start', to: 'l02', module: './shots/s01.js', scene: 'hook', size: 'wide', angle: 'eye', camera: await usePreset('camera', 'hold-breathe', { push: 0.008 }, c1), light: await usePreset('light', 'day', {}, c1) },
    { id: 's02', from: 'l02', to: 'l03', module: './shots/s02.js', scene: 'race', size: 'wide', angle: 'eye', transition: await usePreset('transition', 'data-wipe', { dur: 0.55, means: 'chapter' }, c2), camera: await usePreset('camera', 'hold-breathe', { push: 0.006 }, c2), light: await usePreset('light', 'day', {}, c2) },
    { id: 's03', from: 'l03', to: 'film.end', module: './shots/s03.js', scene: 'recap', size: 'wide', angle: 'eye', transition: await usePreset('transition', 'data-wipe', { dur: 0.55, means: 'scale' }, c3), camera: await usePreset('camera', 'hold-breathe', { push: 0.006 }, c3), light: await usePreset('light', 'day', {}, c3) },
  ],
});`,
    {
      's01.js': `export function draw(f) { f.kit.dataHook({ p: f.p, eyebrow: 'DATA TEST', line1: 'Who led first?', line2: 'Shift Over Time', stats: [{ label: 'Start', value: '100', accent: '#38bdf8' }, { label: 'End', value: '900', accent: '#fb7185' }] }); }`,
      's02.js': `const DATA = { title: 'Test Race', unit: 'B', years: [2000, 2010, 2020], entities: [{ id: 'a', name: 'Alpha', color: '#fb7185', values: [100, 400, 900] }, { id: 'b', name: 'Beta', color: '#38bdf8', values: [220, 380, 620] }] }; export function draw(f) { const y = f.kit.series.pacedYear(f.p, 2000, 2020); f.kit.barRace({ data: DATA, year: y, topN: 2, lang: 'en' }); }`,
      's03.js': `const DATA = { title: 'Test Ribbons', years: [2000, 2010, 2020], entities: [{ id: 'a', name: 'Alpha', color: '#fb7185', values: [100, 400, 900] }, { id: 'b', name: 'Beta', color: '#38bdf8', values: [220, 380, 620] }] }; export function draw(f) { f.kit.bumpChart({ data: DATA, p: f.p, maxRank: 2, title: 'Rank Recap', insight: 'Alpha took the lead' }); }`,
    },
  );
  const res = await prerenderChecks(dir, { raster: 'software' });
  assert.equal(res.status, 'pass', JSON.stringify(res.items?.filter((i) => i.status === 'fail'), null, 1));
  const hashes = [];
  for (let i = 0; i < 2; i++) {
    const open = await openFilm(dir);
    t.after(() => open.close());
    const snap = async (tm) => {
      await open.page.evaluate((s) => { window.__scenedesk.setTime(s * 1000); window.film.render(s); }, tm);
      return sha256(await open.page.screenshot({ type: 'png' }));
    };
    hashes.push([await snap(1.5), await snap(3.25), await snap(4.5), await snap(6.25), await snap(7.8)]);
  }
  assert.deepEqual(hashes[0], hashes[1]);
  assert.equal(new Set(hashes[0]).size, 5);
});

test('the data-chronicle example rings each milestone when its race reaches that year', async () => {
  // the music lands a chime on each `step` mark; a milestone moved in the data and not in the timeline rings early
  // or late, so the marks are held to the years the race shows
  const dir = join(libRoot(), 'styles', 'data-chronicle', 'examples', 'china-gdp-zh');
  const { pacedYear } = await import(pathToFileURL(join(libRoot(), 'styles', 'data-chronicle', 'engine', 'series.js')).href);
  const { CHINA_GDP } = await import(pathToFileURL(join(dir, 'shots', 'series.js')).href);
  const timeline = JSON.parse(readFileSync(join(dir, 'timeline.json'), 'utf8'));
  const race = { from: 3.2, to: 27.2 };
  const [first, last] = [CHINA_GDP.years[0], CHINA_GDP.years.at(-1)];
  const reaches = (year) => {
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 50; i++) {
      const mid = (lo + hi) / 2;
      if (pacedYear(mid, first, last, { startHold: 0.015, endHold: 0.045 }) < year) lo = mid;
      else hi = mid;
    }
    return race.from + lo * (race.to - race.from);
  };
  const steps = timeline.marks.filter((m) => m.kind === 'step');
  const later = CHINA_GDP.milestones.filter((m) => m.year > first);
  assert.equal(steps.length, later.length, 'one step mark for each milestone after the first year');
  for (const m of later) {
    const mark = steps.find((s) => s.name === `milestone-${m.year}`);
    assert.ok(mark, `a step mark for ${m.year}`);
    assert.ok(Math.abs(mark.start - reaches(m.year)) < 0.05, `${m.year}: mark at ${mark.start} s, the race reaches it at ${reaches(m.year).toFixed(2)} s`);
  }
});
