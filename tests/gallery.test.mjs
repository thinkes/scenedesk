// Task 24b: previews of the library's items, and the gallery.
import assert from 'node:assert/strict';
import { cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { gallery, galleryRows, previewItem, usageSnippet, waveform } from '../lib/gallery.mjs';
import { home, libRoot } from '../lib/home.mjs';
import { tmpHome } from './helpers/index.mjs';

/** Copy a repository item into the user's library under another id. */
function copyItem(kind, from, id) {
  const dir = join(home().root, 'library', kind, id);
  cpSync(join(libRoot(), 'library', kind, from), dir, { recursive: true });
  const item = JSON.parse(readFileSync(join(dir, 'item.json'), 'utf8'));
  writeFileSync(join(dir, 'item.json'), `${JSON.stringify({ ...item, id }, null, 2)}\n`);
  return dir;
}

test('a preview is reused by fingerprint and rebuilt when its item changes', async () => {
  tmpHome();
  const dir = copyItem('light', 'day', 'test-light');
  const builds = [];
  const first = await previewItem('test-light', { kind: 'light', seconds: 2 });
  builds.push(first.built);
  builds.push((await previewItem('test-light', { kind: 'light', seconds: 2 })).built);
  writeFileSync(join(dir, 'index.js'), `${readFileSync(join(dir, 'index.js'), 'utf8')}\n// edited\n`);
  const third = await previewItem('test-light', { kind: 'light', seconds: 2 });
  builds.push(third.built);
  assert.deepEqual(builds, [true, false, true]);
  assert.notEqual(third.fingerprint, first.fingerprint);
  assert.ok(existsSync(join(third.dir, 'clip.mp4')) && existsSync(join(third.dir, 'poster.jpg')));
  assert.ok(!existsSync(first.dir), 'the stale preview is removed');
  assert.deepEqual(third.checks.filter((c) => c.status === 'fail'), [], 'the preview passes its checks');
});

test('the gallery lists every index entry once, each with a clip or audio', async () => {
  tmpHome();
  copyItem('transition', 'paper-fade', 'test-fade');
  copyItem('camera', 'hold-breathe', 'test-hold');
  const roots = [{ name: 'user', dir: join(home().root, 'library') }];
  const kinds = ['transition', 'camera', 'sound'];
  const r = await gallery({ roots, kinds, seconds: 2 });
  const rows = galleryRows({ roots, kinds });
  assert.ok(rows.some((row) => row.id === 'test-fade') && rows.some((row) => row.kind === 'sound'));
  assert.equal(r.failed, 0, JSON.stringify(r.tiles.filter((t) => t.error).map((t) => t.error)));
  assert.equal(r.tiles.length, rows.length);
  const html = readFileSync(r.file, 'utf8');
  for (const row of rows) assert.equal(html.split(`id="${row.kind}-${row.id}"`).length - 1, 1, `${row.kind} ${row.id} once`);
  for (const { preview: p } of r.tiles) {
    const file = p.kind === 'sound' ? p.audio : p.clip;
    assert.ok(existsSync(join(p.dir, file)), `${p.id}: ${file}`);
    assert.ok(html.includes(`src="../cache/previews/${p.dir.split(/[\\/]/).pop()}/${file}"`), `${p.id} plays from the page`);
  }
  // a second gallery makes nothing again
  assert.equal((await gallery({ roots, kinds, seconds: 2 })).made, 0);
});

test('a tile offers a line to copy; a sound shows its waveform', () => {
  assert.equal(usageSnippet({ kind: 'camera', id: 'follow', params: { dx: { type: 'number', default: -220 } } }), "camera: await usePreset('camera', 'follow', { dx: -220 }, part('l03', 'l05')),");
  assert.equal(
    usageSnippet({ kind: 'recipe', id: 'new-chapter', params: { title: { type: 'string', default: '' } }, shown: { title: 'Chapter two' } }),
    "const { shots } = await usePreset('recipe', 'new-chapter', { title: \"Chapter two\" }, part('l03', 'l05'));",
  );
  assert.match(usageSnippet({ kind: 'sound', id: 'gong', name: 'pack:gong' }), /"sound": "pack:gong"/);
  const quiet = Float32Array.from({ length: 4800 }, (_, i) => (i < 2400 ? 0.5 : 0.25) * Math.sin(i));
  const w = waveform(quiet);
  assert.equal(w.length, 120);
  assert.equal(Math.max(...w), 1);
  assert.ok(w[100] < 0.55 && w[100] > 0.45, `the quieter half is about half as high: ${w[100]}`);
});
