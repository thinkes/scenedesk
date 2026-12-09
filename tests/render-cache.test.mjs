// The render's plan without a browser: which inputs a cached segment depends on, and how many workers a machine
// gets. Nothing here launches a browser or ffmpeg.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { computeSegmentKeys, runtimeFingerprint } from '../engine/render/cache.mjs';
import { availableMemory, defaultWorkers } from '../engine/render/queue.mjs';
import { tmpDir, write } from './helpers/index.mjs';

/** A small library and a film that uses it, in fresh folders, and a function that computes the film's keys. */
function lab() {
  const lib = tmpDir('library 库');
  const user = tmpDir('user library');
  const film = tmpDir('film 片');
  write(lib, 'engine/runtime/canvas.js', 'export const ink = 1;\n');
  write(lib, 'engine/presets.json', '{"16:9":{"size":[1920,1080]}}\n');
  write(lib, 'engine/fonts.json', '{}\n');
  write(lib, 'techniques/counting/index.js', 'export const count = 1;\n');
  write(lib, 'styles/plain/style.json', '{"slug":"plain"}\n');
  write(lib, 'styles/plain/engine/index.js', 'export const plain = 1;\n');
  write(lib, 'styles/plain/examples/demo/review/checks.md', 'a review\n');
  write(lib, 'styles/other/style.json', '{"slug":"other"}\n');
  write(lib, 'styles/other/engine/parts.js', 'export const part = 1;\n');
  write(lib, 'library/camera/push/item.json', '{"id":"push"}\n');
  write(lib, 'library/camera/push/index.js', 'export const apply = () => [];\n');
  write(lib, 'library/audio/samples/bell.opus', 'not a picture');
  write(lib, 'docs/notes.md', 'prose\n');
  write(user, 'transition/wipe/index.js', 'export const apply = () => ({});\n');
  write(film, 'film.js', 'defineFilm({});\n');
  write(film, 'index.html', '<script type="module" src="film.js"></script>\n');
  write(film, 'timeline.json', '{"duration":2}\n');
  write(film, 'shots/s1.js', 'export function draw() {}\n');
  write(film, 'shots/s2.js', 'export function draw() {}\n');
  const filmObject = { dir: film, json: { name: 'f', style: 'plain' }, style: { dir: join(lib, 'styles', 'plain') }, profile: null };
  const keys = ({ encoder } = {}) =>
    computeSegmentKeys({
      film: filmObject,
      settings: { size: { w: 1920, h: 1080 } },
      mode: 'software',
      reference: 'SwiftShader',
      browserVersion: '1',
      encoder,
      engineVersion: '0.1.0',
      segments: [{ from: 0, to: 24 }, { from: 24, to: 48 }],
      shots: [{ id: 's1', start: 0, end: 1, module: './shots/s1.js' }, { id: 's2', start: 1, end: 2, module: './shots/s2.js' }],
      fps: 24,
      libDir: lib,
      userLibraryDir: user,
    });
  return { lib, user, film, keys };
}

test('a cached segment is not reused once the engine, a style, a technique or a library item it may load changes', () => {
  const same = lab();
  assert.deepEqual(same.keys(), same.keys(), 'the same inputs give the same keys');
  for (const [where, rel, text] of [
    ['lib', 'engine/runtime/canvas.js', 'export const ink = 2;\n'],
    ['lib', 'engine/presets.json', '{"16:9":{"size":[1280,720]}}\n'],
    ['lib', 'styles/other/engine/parts.js', 'export const part = 2;\n'],
    ['lib', 'techniques/counting/index.js', 'export const count = 2;\n'],
    ['lib', 'library/camera/push/index.js', 'export const apply = () => [1];\n'],
    ['user', 'transition/wipe/index.js', 'export const apply = () => ({ x: 1 });\n'],
  ]) {
    const l = lab();
    const before = l.keys();
    write(where === 'lib' ? l.lib : l.user, rel, text);
    const after = l.keys();
    assert.ok(after.every((key, i) => key !== before[i]), `${rel} changes every key`);
  }
});

test('what the page never loads leaves the keys alone, and only the shots a segment draws change its key', () => {
  const l = lab();
  const before = l.keys();
  write(l.lib, 'styles/plain/examples/demo/review/checks.md', 'a newer review\n');
  write(l.lib, 'library/audio/samples/bell.opus', 'another sound');
  write(l.lib, 'docs/notes.md', 'more prose\n');
  assert.deepEqual(l.keys(), before);
  write(l.film, 'shots/s2.js', 'export function draw() { return 2; }\n');
  const after = l.keys();
  assert.equal(after[0], before[0], 'the first segment draws only s1');
  assert.notEqual(after[1], before[1]);
});

test('the encoder settings are part of every key', () => {
  const l = lab();
  assert.notDeepEqual(l.keys({ encoder: { crf: 20 } }), l.keys());
  assert.notDeepEqual(l.keys({ encoder: { preset: 'ultrafast' } }), l.keys());
});

test('the fingerprint of the running library is quick to make and stable', () => {
  const started = performance.now();
  const a = runtimeFingerprint();
  assert.equal(runtimeFingerprint(), a);
  assert.match(a, /^[0-9a-f]{64}$/);
  assert.ok(performance.now() - started < 2000, 'hashing the library takes well under a second or two');
});

test('available memory on macOS counts the inactive and speculative pages vm_stat reports', () => {
  const vmStat = [
    'Mach Virtual Memory Statistics: (page size of 16384 bytes)',
    'Pages free:                                   10000.',
    'Pages active:                                 90000.',
    'Pages inactive:                               50000.',
    'Pages speculative:                             2000.',
    'Pages wired down:                             30000.',
  ].join('\n');
  assert.equal(availableMemory({ platform: 'darwin', vmStat }), (10000 + 50000 + 2000) * 16384);
  assert.ok(availableMemory({ platform: 'darwin', vmStat: 'nothing useful' }) > 0, 'unreadable output falls back to os.freemem()');
  assert.ok(availableMemory({ platform: 'linux' }) > 0);
});

test('workers: 4 with a GPU, three quarters of the cores in software, never more than memory allows', () => {
  const plenty = 64e9;
  assert.equal(defaultWorkers('gpu', { cores: 16, memory: plenty }), 4);
  assert.equal(defaultWorkers('software', { cores: 16, memory: plenty }), 12);
  assert.equal(defaultWorkers('software', { cores: 2, memory: plenty }), 2);
  assert.equal(defaultWorkers('software', { cores: 16, memory: 1.3e9 }), 2);
  assert.equal(defaultWorkers('software', { cores: 16, memory: 100e6 }), 1);
});
