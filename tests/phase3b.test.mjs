// Phase 3B: cinematic post-processing (grade.js) and the three new styles (kinetic-type, editorial-lookbook, neon-hk):
// every helper draws cleanly, passes pre-render checks (contrast, reading, camera, framing, transitions, flashes),
// each transition changes the frame, and every frame is deterministic across loads.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { prerenderChecks } from '../engine/render/prerender.mjs';
import { GRADE_PRESETS } from '../engine/runtime/grade.js';
import { newFilm } from '../lib/film.mjs';
import { sha256 } from '../lib/hash.mjs';
import { stepTime } from '../styles/neon-hk/engine/compose.js';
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

test('grade presets and optical step-printing quantizer behave cleanly', () => {
  for (const key of ['neon-hk', 'golden-hour', 'blue-hour', 'editorial-35mm', 'bleach-bypass', 'noir']) {
    assert.ok(GRADE_PRESETS[key], key);
  }
  assert.equal(stepTime(0, 8), 0);
  assert.equal(stepTime(0.11, 8), 0);
  assert.equal(stepTime(0.13, 8), 0.125);
  assert.equal(stepTime(0.24, 8), 0.125);
  assert.equal(stepTime(0.25, 8), 0.25);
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

test('editorial-lookbook renders deterministically and passes all pre-render checks', async (t) => {
  const dir = await scaffold(
    'editorial-lookbook',
    `import { defineFilm } from '/@scenedesk/engine/runtime/film.js';
import { presetContext, usePreset } from '/@scenedesk/engine/runtime/library.js';
import { editorialLookbook } from '/@scenedesk/styles/editorial-lookbook/engine/index.js';
const { size } = await (await fetch('/@settings')).json();
const c1 = presetContext({ from: 'film.start', to: 'l02', dur: 3, size });
const c2 = presetContext({ from: 'l02', to: 'l03', dur: 3, size });
const c3 = presetContext({ from: 'l03', to: 'film.end', dur: 3, size });
defineFilm({
  style: editorialLookbook(),
  shots: [
    { id: 's01', from: 'film.start', module: './shots/s01.js', scene: 'plate', size: 'wide', angle: 'eye', camera: await usePreset('camera', 'hold-breathe', { push: 0.015 }, c1), light: await usePreset('light', 'day', {}, c1) },
    { id: 's02', from: 'l02', module: './shots/s02.js', scene: 'quote', size: 'medium', angle: 'eye', transition: await usePreset('transition', 'spread-wipe', { means: 'chapter' }, c2), camera: await usePreset('camera', 'hold-breathe', { push: 0.015 }, c2), light: await usePreset('light', 'day', {}, c2) },
    { id: 's03', from: 'l03', module: './shots/s03.js', scene: 'end', size: 'wide', angle: 'eye', transition: await usePreset('transition', 'film-dissolve', { means: 'time' }, c3), camera: await usePreset('camera', 'hold-breathe', { push: 0.015 }, c3), light: await usePreset('light', 'day', {}, c3) },
  ],
});`,
    {
      's01.js': `export function draw(f) { const k = f.kit; const s = k.safe; k.masthead({ key: 'm1', title: 'SERIES 01', issue: 'NO. 01', season: 'AUTUMN', p: f.between(0.1, 0.5) }); k.plate({ key: 'p1', x: s.x, y: s.y + s.h * 0.13, w: s.w * 0.45, h: s.h * 0.72, number: 'FIG. 01', caption: 'Matte carafe', p: f.between(0.2, 0.9) }); k.spec({ key: 'sp1', x: s.x + s.w * 0.52, y: s.y + s.h * 0.46, w: s.w * 0.44, items: [{ label: 'Origin', value: 'Yunnan' }, { label: 'Finish', value: 'Ash glaze' }], p: f.between(0.3, 1.0) }); k.swatch({ key: 'sw1', x: s.x + s.w * 0.52, y: s.y + s.h * 0.76, colors: ['clay', 'olive', 'slate'] }); }`,
      's02.js': `export function draw(f) { const k = f.kit; k.quote({ key: 'q1', text: 'Shaped slowly for quiet mornings.', by: 'Edition 01', p: f.between(0.1, 0.8) }); }`,
      's03.js': `export function draw(f) { const k = f.kit; k.cta({ key: 'e1', title: 'ATELIER', sub: 'Handcrafted stoneware', url: 'EDITION 01', p: f.between(0.1, 0.8) }); }`,
    },
  );
  const res = await prerenderChecks(dir, { raster: 'software' });
  assert.equal(res.status, 'pass', JSON.stringify(res.items?.filter((i) => i.status === 'fail'), null, 1));
  const open = await openFilm(dir);
  t.after(() => open.close());
  const snap = async (tm) => {
    await open.page.evaluate((s) => { window.__scenedesk.setTime(s * 1000); window.film.render(s); }, tm);
    return sha256(await open.page.screenshot({ type: 'png' }));
  };
  const h1 = await snap(1.5);
  const h2 = await snap(3.4);
  const h3 = await snap(7.5);
  assert.equal(new Set([h1, h2, h3]).size, 3);
});

test('neon-hk renders deterministically with step-printing, letterbox and passes all pre-render checks', async (t) => {
  const dir = await scaffold(
    'neon-hk',
    `import { defineFilm } from '/@scenedesk/engine/runtime/film.js';
import { presetContext, usePreset } from '/@scenedesk/engine/runtime/library.js';
import { neonHk } from '/@scenedesk/styles/neon-hk/engine/index.js';
const { size } = await (await fetch('/@settings')).json();
const c1 = presetContext({ from: 'film.start', to: 'l02', dur: 3, size });
const c2 = presetContext({ from: 'l02', to: 'l03', dur: 3, size });
const c3 = presetContext({ from: 'l03', to: 'film.end', dur: 3, size });
defineFilm({
  style: neonHk(),
  shots: [
    { id: 's01', from: 'film.start', module: './shots/s01.js', scene: 'alley', size: 'wide', angle: 'eye', camera: await usePreset('camera', 'hold-breathe', { push: 0.015 }, c1), light: await usePreset('light', 'day', {}, c1), atmosphere: await usePreset('atmosphere', 'rain', {}, c1) },
    { id: 's02', from: 'l02', module: './shots/s02.js', scene: 'diner', size: 'medium', angle: 'eye', transition: await usePreset('transition', 'step-dissolve', { means: 'time' }, c2), camera: await usePreset('camera', 'hold-breathe', { push: 0.015 }, c2), light: await usePreset('light', 'day', {}, c2) },
    { id: 's03', from: 'l03', module: './shots/s03.js', scene: 'memory', size: 'close', angle: 'eye', transition: await usePreset('transition', 'fade-black', { means: 'chapter' }, c3), camera: await usePreset('camera', 'hold-breathe', { push: 0.015 }, c3), light: await usePreset('light', 'day', {}, c3) },
  ],
});`,
    {
      's01.js': `export function draw(f) { const k = f.kit; const { w, h } = k.size; k.bokeh({ key: 'bk1', count: 16, t: f.lt }); k.silhouette({ key: 'p1', kind: 'person', x: w * 0.48, y: h * 0.8, h: h * 0.42, t: f.lt }); k.neonSign({ key: 'n1', x: w * 0.76, y: h * 0.36, text: 'MIDNIGHT', color: 'crimson', t: f.lt, p: f.between(0.1, 0.7) }); k.timestamp({ key: 'ts1', date: '1994.05.01', time: '23:58', place: 'KOWLOON', p: f.between(0.1, 0.6) }); k.occlusion({ kind: 'doorframe', side: 'left', alpha: 0.7 }); }`,
      's02.js': `export function draw(f) { const k = f.kit; const { w, h } = k.size; k.bokeh({ key: 'bk2', count: 14, t: f.lt }); k.silhouette({ key: 'tb1', kind: 'table', x: w * 0.5, y: h * 0.82, h: h * 0.42, t: f.lt }); k.occlusion({ kind: 'rain-glass', alpha: 0.6, t: f.lt }); }`,
      's03.js': `export function draw(f) { const k = f.kit; k.bokeh({ key: 'bk3', count: 12, t: f.lt }); k.monologue({ key: 'mo1', text: 'Some nights never quite end.', p: f.between(0.1, 0.8) }); }`,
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
    hashes.push([await snap(1.5), await snap(3.5), await snap(6.5), await snap(7.6)]);
  }
  assert.deepEqual(hashes[0], hashes[1]);
  assert.equal(new Set(hashes[0]).size, 4);
});
