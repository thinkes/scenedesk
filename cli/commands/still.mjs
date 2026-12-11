// `scenedesk still <film> --at <seconds|anchor> [--out file.png]`: one frame of the film as a PNG, rendered the
// way the film renders (its raster mode, its seed). For looking at a frame without rendering the film: an agent
// can read the picture, and a person can open it. Several times at once: --at 1.5,4,9.2.
import { mkdir } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { withFilmPage } from '../../engine/render/open.mjs';
import { loadFilm } from '../../lib/film.mjs';
import { madeSources, recordMade } from '../../lib/made.mjs';
import { command, UsageError } from '../command.mjs';

const USAGE = 'usage: scenedesk still <film> --at <seconds|anchor>[,…] [--out file.png | --dir folder] [--raster gpu|software]';

export const summary = 'one frame of the film as a PNG';

export const run = command('still', USAGE, { positionals: [1, 1], options: { at: { type: 'string' }, out: { type: 'string' }, dir: { type: 'string' }, raster: { type: 'string' } } }, async ({ values, positionals }, { stdout }) => {
  if (!values.at) throw new UsageError('say when: --at 3.5 (seconds) or --at l02@horse (an anchor)');
  if (values.raster && !['gpu', 'software'].includes(values.raster)) throw new UsageError('--raster must be gpu or software');
  const film = loadFilm(positionals[0]);
  const times = values.at.split(',').map((s) => s.trim()).filter(Boolean);
  const outDir = values.dir ? resolve(values.dir) : join(film.dir, 'review', 'stills');
  await withFilmPage(film.dir, async (page) => {
    for (const at of times) {
      const t = await page.evaluate(async (spec) => {
        const n = Number(spec);
        const time = Number.isFinite(n) ? n : (await import('/@scenedesk/engine/runtime/anchors.js')).resolveAnchor(spec, await (await fetch('./timeline.json')).json());
        window.__scenedesk.setTime(time * 1000);
        window.film.render(time);
        return time;
      }, at);
      const file = values.out && times.length === 1 ? resolve(values.out) : join(outDir, `${String(t.toFixed(2)).replace('.', '_')}s.png`);
      await mkdir(dirname(file), { recursive: true });
      await page.screenshot({ path: file, type: 'png' });
      stdout.write(`${t.toFixed(3)} s → ${file}\n`);
    }
  }, { raster: values.raster });
  // frames looked at where the film keeps them count, for `scenedesk status`, as made from these shots
  if (!values.out && !values.dir) recordMade(film.dir, 'review/stills', madeSources(film)['review/stills']);
  return 0;
});
