// Phase 3E: private user style forking (`scenedesk style fork`),
// and incremental segment rendering cache hit / transition-aware invalidation.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { forkStyle, run as runStyleCli } from '../cli/commands/style.mjs';
import { prerenderChecks } from '../engine/render/prerender.mjs';
import { renderFilm } from '../engine/render/queue.mjs';
import { decodeFrames } from '../lib/ffmpeg.mjs';
import { listStyles, loadFilm, loadStyle, newFilm } from '../lib/film.mjs';
import { tmpDir } from './helpers/index.mjs';

test('scenedesk style fork creates a private user style in SCENEDESK_HOME that builds and passes pre-render checks', async () => {
  const homeDir = tmpDir('phase3e-home');
  const prevHome = process.env.SCENEDESK_HOME;
  process.env.SCENEDESK_HOME = homeDir;
  try {
    const forked = await forkStyle('kinetic-type', 'midnight-brand', {
      name: 'Midnight Brand',
      genre: 'commercial',
      accent: '#ff4d6d',
    });
    assert.equal(forked.slug, 'midnight-brand');
    assert.equal(forked.source, 'user');
    assert.equal(forked.json.name, 'Midnight Brand');
    assert.equal(forked.json.forkedFrom, 'kinetic-type');
    assert.equal(forked.json.genre, 'commercial');
    assert.equal(forked.json.palette.accent, '#ff4d6d');
    assert.ok(listStyles().includes('midnight-brand'));
    assert.equal(loadStyle('midnight-brand').source, 'user');
    // the example films (and their renders) stay with the base style, and the fork's guide says where they are
    assert.equal(existsSync(join(forked.dir, 'examples')), false);
    assert.match(readFileSync(join(forked.dir, 'STYLE.md'), 'utf8'), /a fork of `kinetic-type`; its example films are the base style's/);

    // Verify CLI list and show work with user styles
    let out = '';
    const code = await runStyleCli(['list'], { stdout: { write: (s) => { out += s; } }, stderr: { write: () => {} } });
    assert.equal(code, 0);
    assert.match(out, /midnight-brand\s+commercial\s+\[user\]\s+Midnight Brand/);

    // Create a film using the private forked style and run full Chromium pre-render checks
    const filmDir = join(tmpDir('phase3e-fork-film'), 'spot');
    const film = await newFilm(filmDir, { style: 'midnight-brand' });
    assert.equal(film.json.style, 'midnight-brand');
    assert.equal(film.json.genre, 'commercial');
    assert.match(readFileSync(join(filmDir, 'film.js'), 'utf8'), /\/@scenedesk\/styles\/midnight-brand\/engine\/index\.js/);
    writeFileSync(join(filmDir, 'timeline.json'), `${JSON.stringify({ duration: 4, lines: [] }, null, 2)}\n`);
    const loaded = loadFilm(filmDir);
    assert.equal(loaded.style.source, 'user');

    const result = await prerenderChecks(filmDir, { raster: 'software' });
    assert.equal(result.status, 'pass', `forked user style failed pre-render checks: ${result.summary}`);
  } finally {
    if (prevHome === undefined) delete process.env.SCENEDESK_HOME;
    else process.env.SCENEDESK_HOME = prevHome;
    rmSync(homeDir, { recursive: true, force: true });
  }
});

test('incremental segment render cache hits unchanged shots and invalidates edited shots + downstream transitions', async () => {
  const dir = join(tmpDir('phase3e-cache'), 'three-shot');
  await newFilm(dir, { style: 'kinetic-type' });

  // Fast tiny 3-shot film at 12 fps (36 frames total, 3 segments) so encoding finishes in seconds.
  const fj = JSON.parse(readFileSync(join(dir, 'film.json'), 'utf8'));
  fj.fps = 12;
  fj.size = [320, 180];
  writeFileSync(join(dir, 'film.json'), `${JSON.stringify(fj, null, 2)}\n`);
  writeFileSync(join(dir, 'timeline.json'), `${JSON.stringify({ duration: 3, lines: [] }, null, 2)}\n`);

  mkdirSync(join(dir, 'shots'), { recursive: true });
  writeFileSync(join(dir, 'shots', 's01.js'), `export function draw(f) { f.kit.stomp({ key: 's1', text: 'ONE', theme: 'dark' }); }\n`);
  writeFileSync(join(dir, 'shots', 's02.js'), `export function draw(f) { f.kit.stomp({ key: 's2', text: 'TWO', theme: 'accent' }); }\n`);
  writeFileSync(join(dir, 'shots', 's03.js'), `export function draw(f) { f.kit.stomp({ key: 's3', text: 'THREE', theme: 'light' }); }\n`);
  writeFileSync(
    join(dir, 'film.js'),
    `import { defineFilm } from '/@scenedesk/engine/runtime/film.js';
import { kineticType } from '/@scenedesk/styles/kinetic-type/engine/index.js';

defineFilm({
  style: kineticType(),
  shots: [
    { id: 's01', from: 0, to: 1, module: './shots/s01.js', scene: 'a', size: 'wide', angle: 'eye' },
    { id: 's02', from: 1, to: 2, module: './shots/s02.js', scene: 'b', size: 'wide', angle: 'eye' },
    { id: 's03', from: 2, to: 3, module: './shots/s03.js', scene: 'c', size: 'wide', angle: 'eye', transition: { kind: 'snap-wipe', dur: 0.4, means: 'chapter', why: 'next act' } },
  ],
});
`,
  );

  // 1. Cold render: all 3 segments rendered and saved to cache
  const r1 = await renderFilm({ filmDir: dir, out: 'r1.mp4', workers: 1, raster: 'software' });
  assert.equal(r1.frames, 36);
  assert.equal(r1.renderedSegments, 3);
  assert.equal(r1.cachedSegments, 0);
  assert.ok(existsSync(join(dir, 'out', '.segments')));

  // 2. Warm render (even after film.json.raster locked on r1): all 3 segments hit cache
  const r2 = await renderFilm({ filmDir: dir, out: 'r2.mp4', workers: 1, raster: 'software' });
  assert.equal(r2.renderedSegments, 0);
  assert.equal(r2.cachedSegments, 3);

  // 3. Edit ONLY s03.js: s01 & s02 hit cache, only s03 re-renders
  writeFileSync(join(dir, 'shots', 's03.js'), `export function draw(f) { f.kit.stomp({ key: 's3', text: 'FINAL', theme: 'accent' }); }\n`);
  const r3 = await renderFilm({ filmDir: dir, out: 'r3.mp4', workers: 1, raster: 'software' });
  assert.equal(r3.cachedSegments, 2);
  assert.equal(r3.renderedSegments, 1);

  // 4. Edit s02.js: s01 hits cache, BOTH s02 and s03 (which transitions from s02) re-render
  writeFileSync(join(dir, 'shots', 's02.js'), `export function draw(f) { f.kit.stomp({ key: 's2', text: 'NEXT', theme: 'light' }); }\n`);
  const r4 = await renderFilm({ filmDir: dir, out: 'r4.mp4', workers: 1, raster: 'software' });
  assert.equal(r4.cachedSegments, 1);
  assert.equal(r4.renderedSegments, 2);

  // 5. Clean --no-cache render matches incremental render pixel-for-pixel
  const r5 = await renderFilm({ filmDir: dir, out: 'r5.mp4', workers: 1, raster: 'software', cache: false });
  assert.equal(r5.cachedSegments, 0);
  assert.equal(r5.renderedSegments, 3);
  const f4 = (await decodeFrames(r4.out)).frames;
  const f5 = (await decodeFrames(r5.out)).frames;
  assert.equal(f4.length, f5.length);
  assert.ok(f4.every((buf, i) => buf.equals(f5[i])), 'incremental cached render must match uncached render pixel-for-pixel');
});
