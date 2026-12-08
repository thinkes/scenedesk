// Phase 3C: deterministic video clip layer (`media/` + `kit.clip`), beat-grid timeline anchors,
// and native sync audio stem mixing (`mix/sync.wav`).
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { beatTimeline, buildBeatGrid } from '../audio/beats.mjs';
import { mix } from '../audio/mix.mjs';
import { prerenderChecks } from '../engine/render/prerender.mjs';
import { resolveAnchor } from '../engine/runtime/anchors.js';
import { run as runMedia } from '../cli/commands/media.mjs';
import { loadFilm, newFilm } from '../lib/film.mjs';
import { sha256 } from '../lib/hash.mjs';
import { readMediaManifest } from '../lib/media.mjs';
import { readWav } from '../lib/wav.mjs';
import { tmpDir } from './helpers/index.mjs';
import { openFilm } from './helpers/page.mjs';

test('beat grid and anchors resolve beat.N, bar.N and drop.N with offsets', () => {
  const tl = beatTimeline({ bpm: 120, duration: 4, beatsPerBar: 4, drops: [2.0] });
  assert.equal(tl.bpm, 120);
  assert.equal(tl.beats[0], 0);
  assert.equal(tl.beats[1], 0.5);
  assert.equal(resolveAnchor('beat.1', tl), 0);
  assert.equal(resolveAnchor('beat.3', tl), 1);
  assert.equal(resolveAnchor('bar.2', tl), 2);
  assert.equal(resolveAnchor('drop.1', tl), 2);
  assert.equal(resolveAnchor('beat.3+0.15', tl), 1.15);
  assert.equal(buildBeatGrid({ bpm: 100, duration: 3 }).beats.length, 6);
});

test('media import, kit.clip deterministic rendering, and native sync audio mix end-to-end', async (t) => {
  const work = tmpDir('p3c-media');
  const sampleMp4 = join(work, 'sample.mp4');
  // Generate a real 2 s 24 fps test video with a 440 Hz audio tone via ffmpeg
  execFileSync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-f', 'lavfi', '-i', 'testsrc2=duration=2:size=640x360:rate=24',
    '-f', 'lavfi', '-i', 'sine=frequency=440:duration=2:sample_rate=48000',
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac',
    sampleMp4,
  ]);

  const filmDir = join(work, 'clip-demo');
  await newFilm(filmDir, { style: 'kinetic-type', lang: 'en' });
  const tl = beatTimeline({ bpm: 120, duration: 2.5, drops: [1.0] });
  writeFileSync(join(filmDir, 'timeline.json'), JSON.stringify(tl, null, 2));

  let out = '';
  let err = '';
  const io = { stdout: { write: (s) => (out += s) }, stderr: { write: (s) => (err += s) } };
  assert.equal(
    await runMedia(['import', filmDir, sampleMp4, '--name', 'city-night', '--licence', 'CC0-1.0', '--source', 'ffmpeg testsrc2'], io),
    0,
    err,
  );
  const manifest = readMediaManifest(filmDir);
  assert.equal(manifest.clips['city-night'].frameCount, 48);
  assert.equal(manifest.clips['city-night'].audio, 'media/audio/city-night.wav');
  assert.ok(existsSync(join(filmDir, 'media', 'frames', 'city-night', 'f00001.jpg')));
  assert.ok(existsSync(join(filmDir, 'media', 'audio', 'city-night.wav')));

  // Schedule clip audio into sync stem at beat.2 (0.5 s)
  assert.equal(await runMedia(['sync', filmDir, 'city-night', '--at', 'beat.2', '--in', '0', '--dur', '1.5', '--gain', '-6'], io), 0, err);

  // Wire film.js + shot using kit.clip with stepPrint
  writeFileSync(
    join(filmDir, 'film.js'),
    `import { defineFilm } from '/@scenedesk/engine/runtime/film.js';
import { kineticType } from '/@scenedesk/styles/kinetic-type/engine/index.js';
defineFilm({
  style: kineticType(),
  shots: [{ id: 's01', from: 'film.start', module: './shots/s01.js', scene: 'clip', size: 'wide', angle: 'eye' }],
});`,
  );
  mkdirSync(join(filmDir, 'shots'), { recursive: true });
  writeFileSync(
    join(filmDir, 'shots', 's01.js'),
    `export function draw(f) {
  const k = f.kit;
  k.clip('city-night', { t: f.lt, loop: true, stepPrint: true, stepFps: 12, fit: 'cover' });
  k.pill({ key: 'ts', text: '2026.12.07', x: k.size.w / 2, y: k.size.h * 0.85 });
}`,
  );

  // Pre-render checks + cross-load determinism + frame progression
  const res = await prerenderChecks(filmDir, { raster: 'software' });
  assert.equal(res.status, 'pass', JSON.stringify(res.items?.filter((i) => !i.ok), null, 1));

  const hashes = [];
  for (let i = 0; i < 2; i++) {
    const open = await openFilm(filmDir);
    t.after(() => open.close());
    const snap = async (tm) => {
      await open.page.evaluate((s) => { window.__scenedesk.setTime(s * 1000); window.film.render(s); }, tm);
      return sha256(await open.page.screenshot({ type: 'png' }));
    };
    hashes.push([await snap(0.1), await snap(0.8), await snap(1.6)]);
  }
  assert.deepEqual(hashes[0], hashes[1], 'video clip frames are deterministic across loads');
  assert.equal(new Set(hashes[0]).size, 3, 'video clip advances over time');

  // Mix native sync audio into mix/sync.wav and mix/premaster.wav
  const film = loadFilm(filmDir);
  await mix(film, { facts: { events: [], shots: [{ id: 's01', start: 0, end: 2.5 }] } });
  const syncWav = readWav(join(filmDir, 'mix', 'sync.wav'));
  let peak = 0;
  for (let i = 0; i < syncWav.channels[0].length; i++) peak = Math.max(peak, Math.abs(syncWav.channels[0][i]));
  assert.ok(peak > 0.04 && peak < 0.06, `expected -6 dB gain on 0.1-amp sine (~0.05), got peak ${peak}`);
});
