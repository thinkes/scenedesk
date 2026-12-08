// Delivery of a film narrated in a macOS voice: its own file, so it runs beside tests/deliver.test.mjs.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { mix } from '../audio/mix.mjs';
import { master, mux } from '../audio/master.mjs';
import { renderFilm } from '../engine/render/queue.mjs';
import { deliver } from '../lib/deliver.mjs';
import { loadFilm } from '../lib/film.mjs';
import { tmpDir, tmpHome, writeJson } from './helpers/index.mjs';
import { smallFilm } from './helpers/small-film.mjs';

const SR = 48000;

test('deliver skips exporting FLAC for macOS say voices and notes the Apple SLA restriction in CREDITS.md', async () => {
  tmpHome();
  const dir = await smallFilm('say-draft', tmpDir('deliver-say'));
  writeJson(join(dir, 'voice', 'voice.json'), { l01: { provider: 'system', model: 'say:Daniel', voice: 'Daniel', words: null, sampleRate: SR, duration: 2, text: 'A horse ran away.' } });
  await renderFilm({ filmDir: dir, raster: 'software', workers: 1 });
  const film = loadFilm(dir);
  await mix(film);
  const m = await master(film);
  await mux(join(dir, 'out', 'picture.mp4'), m.out, join(dir, 'out', 'film.mp4'), { fps: 24 });
  await deliver(dir, { raster: 'software' });
  assert.equal(existsSync(join(dir, 'voice', 'l01.flac')), false, 'macOS say audio is not archived as FLAC');
  assert.match(readFileSync(join(dir, 'out', 'CREDITS.md'), 'utf8'), /Apple macOS SLA forbids public sharing or redistribution/);
});
