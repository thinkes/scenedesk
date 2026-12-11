// Task 6: text drawing, per-film font subsets, the glyph coverage check.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fontFile, glyphCheck, subsetFonts } from '../lib/fonts.mjs';
import { loadFilm, newFilm } from '../lib/film.mjs';
import { runPython } from '../lib/py.mjs';
import { tmpDir } from './helpers/index.mjs';
import { copyFixture, openFilm, REPO } from './helpers/page.mjs';

const FONTINFO = join(REPO, 'lib', 'py', 'fontinfo.py');

test('a subset of LXGW WenKai keeps the film characters and drops the rest', async () => {
  const out = join(tmpDir('字体 子集'), 'wenkai.ttf');
  const chars = [...'塞翁失马'].map((c) => c.codePointAt(0));
  const r = await runPython(FONTINFO, { op: 'subset', font: fontFile('LXGW WenKai'), out, codepoints: chars });
  assert.equal(r.codepoints, 4);
  const { codepoints } = await runPython(FONTINFO, { op: 'cmap', font: out });
  assert.ok(codepoints.includes(0x585e));
  assert.ok(!codepoints.includes('龘'.codePointAt(0)));
});

test('subsetFonts writes a subset per family from the film text, and reuses it', async () => {
  const d = copyFixture('glyphs', join(tmpDir('片 字体'), 'film'));
  const film = loadFilm(d);
  const first = await subsetFonts(film);
  assert.ok(first['EB Garamond'].codepoints > 90);
  // 印 comes from the ink-wash engine (a seal's default character, drawn in the seal hand, not in EB Garamond)
  assert.deepEqual(first['EB Garamond'].missing.sort(), ['🐎', '印', '龘'].sort());
  const files = readdirSync(join(d, 'fonts')).sort();
  const times = files.map((f) => statSync(join(d, 'fonts', f)).mtimeMs);
  const again = await subsetFonts(film);
  assert.deepEqual(again, first);
  // nothing is written again: the render cache keys on the times of the files in fonts/
  assert.deepEqual(files.map((f) => statSync(join(d, 'fonts', f)).mtimeMs), times);
});

test('a subset holds what the style\'s helpers draw on their own, such as a seal\'s default character', async () => {
  const dir = join(tmpDir('helpers'), 'seal');
  await newFilm(dir, { style: 'ink-wash', lang: 'en' });
  await subsetFonts(loadFilm(dir));
  const manifest = JSON.parse(readFileSync(join(dir, 'fonts', 'manifest.json'), 'utf8'));
  const { codepoints } = await runPython(FONTINFO, { op: 'cmap', font: join(dir, 'fonts', manifest['Ma Shan Zheng'].file) });
  assert.ok(codepoints.includes('印'.codePointAt(0)), 'seal.js uses 印 as the default seal character');
});

test('the glyph check names the characters a font lacks', async () => {
  const r = await glyphCheck([{ id: 'glyph-test', text: '龘 test 🐎', family: 'EB Garamond' }, { id: 'ok', text: 'Nine in ten', family: 'EB Garamond' }]);
  assert.equal(r.status, 'fail');
  assert.equal(r.items.length, 1);
  assert.deepEqual(r.items[0].missing, ['龘', '🐎']);
});

test('the recorded box contains the drawn pixels', async () => {
  const film = await openFilm(copyFixture('good'));
  try {
    const { box, ink } = await film.page.evaluate(async () => {
      const { drawText } = await import('/@scenedesk/engine/runtime/text.js');
      const c = document.createElement('canvas');
      c.width = 800;
      c.height = 200;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      const box = drawText(ctx, { id: 'probe', text: 'Nine in ten', x: 400, y: 100, size: 64, family: 'EB Garamond', color: '#000' });
      const { data } = ctx.getImageData(0, 0, c.width, c.height);
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
        if (data[(y * c.width + x) * 4 + 3] > 8) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
      }
      return { box, ink: { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 } };
    });
    assert.ok(ink.x >= box.x - 2 && ink.x + ink.w <= box.x + box.w + 2, JSON.stringify({ box, ink }));
    assert.ok(ink.y >= box.y - 2 && ink.y + ink.h <= box.y + box.h + 2, JSON.stringify({ box, ink }));
  } finally {
    await film.close();
  }
});
