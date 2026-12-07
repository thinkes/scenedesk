// Task 7: capture, encoding and the colour pipeline, with one worker.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { renderRange } from '../engine/render/capture.mjs';
import { startEncoder } from '../engine/render/encode.mjs';
import { decodeFrames, probeVideo } from '../lib/ffmpeg.mjs';
import { tmpDir } from './helpers/index.mjs';
import { readIndex } from './helpers/frames.mjs';
import { copyFixture, openFilm } from './helpers/page.mjs';

// Render frames [0, frames) of a fixture film to an MP4 with one page and one encoder.
async function encodeFixture(name, frames) {
  const film = await openFilm(copyFixture(name));
  const out = join(tmpDir('编码 out'), `${name}.mp4`);
  try {
    const enc = startEncoder({ fps: 24, out });
    await renderRange(film.page, { from: 0, to: frames, fps: 24, onFrame: (jpeg) => enc.write(jpeg) });
    await enc.end();
  } finally {
    await film.close();
  }
  return out;
}


const PATCHES = [
  ['white', [255, 255, 255]], ['black', [0, 0, 0]], ['grey', [128, 128, 128]], ['paper', [239, 232, 218]],
  ['ink', [27, 26, 23]], ['red', [255, 0, 0], true], ['green', [0, 255, 0], true], ['blue', [0, 0, 255], true],
];

test('the colour pipeline: exact tags, and flat patches survive the round trip', async () => {
  const bars = await encodeFixture('bars', 12);
  const info = await probeVideo(bars);
  assert.deepEqual(
    { pix_fmt: info.pix_fmt, color_space: info.color_space, color_primaries: info.color_primaries, color_transfer: info.color_transfer, color_range: info.color_range },
    { pix_fmt: 'yuv420p', color_space: 'bt709', color_primaries: 'bt709', color_transfer: 'bt709', color_range: 'tv' },
  );
  assert.equal(info.frames, 12);
  const { frames, width } = await decodeFrames(bars, { from: 5, count: 1 });
  for (const [i, [name, want, saturated]] of PATCHES.entries()) {
    const got = [0, 0, 0];
    let n = 0;
    for (let y = 40; y < 140; y++) for (let x = i * 40 + 12; x < i * 40 + 28; x++) {
      const p = (y * width + x) * 3;
      got[0] += frames[0][p]; got[1] += frames[0][p + 1]; got[2] += frames[0][p + 2]; n++;
    }
    const mean = got.map((v) => v / n);
    const err = Math.max(...mean.map((v, k) => Math.abs(v - want[k])));
    assert.ok(err <= (saturated ? 6 : 3), `${name}: got ${mean.map((v) => v.toFixed(1))} want ${want} (error ${err.toFixed(2)})`);
  }
});

test('every frame shows its own index', async () => {
  const counter = await encodeFixture('counter', 48);
  const { frames } = await decodeFrames(counter);
  assert.deepEqual(frames.map((f) => readIndex(f)), Array.from({ length: 48 }, (_, i) => i));
});
