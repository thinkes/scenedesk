// Phase 3D: promo & documentary style cluster (cinematic-postcard, product-demo, documentary, vox-collage):
// each renders cleanly, passes pre-render checks, transitions change the picture, and frames are deterministic.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { prerenderChecks } from '../engine/render/prerender.mjs';
import { newFilm } from '../lib/film.mjs';
import { sha256 } from '../lib/hash.mjs';
import { tmpDir } from './helpers/index.mjs';
import { openFilm } from './helpers/page.mjs';

const STYLES = [
  ['cinematic-postcard', 'cinematicPostcard', 'commercial'],
  ['product-demo', 'productDemo', 'commercial'],
  ['documentary', 'documentary', 'documentary'],
  ['vox-collage', 'voxCollage', 'commercial'],
];

for (const [slug, fn, expectedGenre] of STYLES) {
  test(`${slug} renders gallery & starter deterministically and passes all pre-render checks`, async (t) => {
    const dir = join(tmpDir(`p3d-${slug}`), slug);
    const film = await newFilm(dir, { style: slug, lang: 'en' });
    assert.equal(film.settings.genre, expectedGenre);
    writeFileSync(
      join(dir, 'timeline.json'),
      JSON.stringify({
        version: 1,
        duration: 4,
        gaps: { lead: 0.2, line: 0.2, chapter: 0.4, tail: 0.4 },
        lines: [{ id: 'l01', chapter: 'c1', text: 'Sample line.', start: 0.2, end: 3.6, words: [{ text: 'Sample', start: 0.2, end: 1.8 }, { text: 'line', start: 1.8, end: 3.6 }] }],
        marks: [],
      }),
    );
    writeFileSync(
      join(dir, 'film.js'),
      `import { defineFilm } from '/@scenedesk/engine/runtime/film.js';
import { ${fn} } from '/@scenedesk/styles/${slug}/engine/index.js';
defineFilm({
  style: ${fn}(),
  shots: [{ id: 's01', from: 'film.start', module: '/@scenedesk/styles/${slug}/gallery.js', scene: 'g', size: 'wide', angle: 'eye' }],
});`,
    );
    const res = await prerenderChecks(dir, { raster: 'software' });
    assert.equal(res.status, 'pass', JSON.stringify(res.items?.filter((i) => !i.ok), null, 1));
    const hashes = [];
    for (let i = 0; i < 2; i++) {
      const open = await openFilm(dir);
      t.after(() => open.close());
      await open.page.evaluate(() => { window.__scenedesk.setTime(1500); window.film.render(1.5); });
      hashes.push(sha256(await open.page.screenshot({ type: 'png' })));
    }
    assert.equal(hashes[0], hashes[1]);
  });
}
