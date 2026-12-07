// Task 8: the work queue, workers, concat, one raster mode, clean interruption.
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { test } from 'node:test';
import { planSegments, renderFilm } from '../engine/render/queue.mjs';
import { decodeFrames } from '../lib/ffmpeg.mjs';
import { readJson, tmpDir } from './helpers/index.mjs';
import { copyFixture } from './helpers/page.mjs';
import { alive, descendants, spawnCli } from './helpers/proc.mjs';
import { readIndex } from './helpers/frames.mjs';

const range = (a, b) => Array.from({ length: b - a }, (_, i) => a + i);
const tmpRenderDirs = (d) => (existsSync(join(d, 'out')) ? readdirSync(join(d, 'out')).filter((n) => n.startsWith('.render-')) : []);

test('segments cover every frame once, break at shots and split long shots', () => {
  let seed = 1;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let run = 0; run < 200; run++) {
    const shots = [];
    let t = 0;
    const n = 1 + Math.floor(random() * 8);
    for (let i = 0; i < n; i++) {
      const len = 0.05 + random() * 12;
      shots.push({ id: `s${i}`, start: t, end: t + len });
      t += len;
    }
    const segments = planSegments(shots, 24, { maxFrames: 48 });
    const frames = segments.flatMap((s) => range(s.from, s.to));
    assert.deepEqual(frames, range(0, Math.round(t * 24)));
    assert.ok(segments.every((s) => s.to - s.from <= 48));
  }
});

test('6 shots, 2 workers, a CJK path: every index in order, the same as 1 worker, and the raster locked', async () => {
  const d = copyFixture('counter', join(tmpDir('渲染 测试'), 'film'));
  const a = await renderFilm({ filmDir: d, out: 'a.mp4', workers: 2, raster: 'software' });
  assert.equal(a.frames, 240);
  const framesA = (await decodeFrames(a.out)).frames;
  assert.deepEqual(framesA.map((f) => readIndex(f)), range(0, 240));
  const b = await renderFilm({ filmDir: d, out: 'b.mp4', workers: 1, raster: 'software' });
  const framesB = (await decodeFrames(b.out)).frames;
  assert.ok(framesA.every((f, i) => f.equals(framesB[i])));
  assert.equal(readJson(d, 'film.json').raster, 'software');
  assert.deepEqual(tmpRenderDirs(d), []);
});

test('a worker on a different renderer aborts the render and leaves nothing', async () => {
  const d = copyFixture('counter', join(tmpDir('renderer'), 'film'));
  await assert.rejects(
    renderFilm({ filmDir: d, out: 'c.mp4', workers: 2, raster: 'software', env: { SCENEDESK_TEST_RENDERER_OVERRIDE: '1:llvmpipe' } }),
    /worker 1/,
  );
  assert.equal(existsSync(join(d, 'out', 'c.mp4')), false);
  assert.deepEqual(tmpRenderDirs(d), []);
});

test('Ctrl-C mid-render: exits, leaves no process and no temporary files; a rerun is correct', async () => {
  const d = copyFixture('counter', join(tmpDir('中断 render'), 'film'));
  const p = spawnCli(['render', d, '--raster', 'software', '--skip-checks', '--workers', '2'], { waitFor: /segment 1\/\d+ done/ });
  await p.ready;
  const before = descendants(p.child.pid);
  assert.ok(before.length > 0, 'the render had started its browsers and encoders');
  p.child.kill('SIGINT');
  const result = await p.exit;
  assert.notEqual(result.code, 0, result.stdout + result.stderr);
  for (let i = 0; i < 30 && before.some(alive); i++) await sleep(100);
  assert.deepEqual(before.filter(alive), []);
  assert.deepEqual(tmpRenderDirs(d), []);
  const again = await renderFilm({ filmDir: d, out: 'd.mp4', raster: 'software', workers: 2 });
  assert.deepEqual((await decodeFrames(again.out)).frames.map((f) => readIndex(f)), range(0, 240));
});
