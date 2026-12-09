// `scenedesk render <film>`: the picture, out/picture.mp4. It subsets the fonts, runs the pre-render checks
// (and stops on a failure unless --skip-checks), reports an estimate, then renders with a pool of workers.
// Ctrl-C stops it cleanly: no browser or encoder is left running and no temporary file is left behind.
import { detectRaster } from '../../engine/render/browser.mjs';
import { estimateRender, formatSeconds } from '../../engine/render/estimate.mjs';
import { prerenderChecks } from '../../engine/render/prerender.mjs';
import { defaultWorkers, renderFilm } from '../../engine/render/queue.mjs';
import { writeCheck } from '../../lib/checks.mjs';
import { loadFilm } from '../../lib/film.mjs';
import { subsetFonts } from '../../lib/fonts.mjs';
import { command, UsageError, withSignals } from '../command.mjs';

const USAGE = 'usage: scenedesk render <film> [--workers N] [--frames A:B] [--out FILE] [--raster gpu|software] [--relock] [--skip-checks] [--draft] [--no-cache]';

export const summary = 'render the picture to out/picture.mp4, reusing unchanged segments';

export const run = command('render', USAGE, {
  positionals: [1, 1],
  options: {
    workers: { type: 'string' },
    frames: { type: 'string' },
    out: { type: 'string' },
    raster: { type: 'string' },
    relock: { type: 'boolean' },
    'skip-checks': { type: 'boolean' },
    draft: { type: 'boolean' },
    'no-cache': { type: 'boolean' },
  },
}, async ({ values, positionals }, { stdout }) => {
  const film = loadFilm(positionals[0]);
  const workers = values.workers === undefined ? undefined : Number(values.workers);
  if (workers !== undefined && !(Number.isInteger(workers) && workers > 0)) throw new UsageError('--workers must be a whole number above 0');
  let frames;
  if (values.frames) {
    const m = /^(\d+):(\d+)$/.exec(values.frames);
    if (!m || Number(m[2]) <= Number(m[1])) throw new UsageError('--frames must be A:B with B > A');
    frames = [Number(m[1]), Number(m[2])];
  }
  if (values.raster && !['gpu', 'software'].includes(values.raster)) throw new UsageError('--raster must be gpu or software');

  const raster = values.raster ?? (values.relock ? undefined : film.json.raster) ?? (await detectRaster()).raster;
  stdout.write('fonts: subsetting for this film\n');
  await subsetFonts(film);

  if (!values['skip-checks']) {
    stdout.write(`checks: pre-render checks (${raster})\n`);
    const result = await prerenderChecks(film.dir, { raster });
    await writeCheck(film.dir, result);
    if (result.status === 'fail') {
      stdout.write(`checks failed: ${result.summary}\nFix them, or render with --skip-checks.\n`);
      return 1;
    }
  }
  const count = workers ?? defaultWorkers(raster);
  const estimate = await estimateRender(film.dir, { workers: count, raster });
  stdout.write(`estimate: ${formatSeconds(estimate.seconds)} (${raster}, ${count} workers, ${estimate.frames} frames)\n`);

  const result = await withSignals((signal) =>
    renderFilm({
      filmDir: film.dir,
      out: values.out ?? 'picture.mp4',
      workers: count,
      raster: values.raster ?? (values.relock ? undefined : raster),
      relock: values.relock,
      frames,
      signal,
      encoder: values.draft ? { preset: 'veryfast', crf: 20 } : {},
      cache: !values['no-cache'],
      onProgress: ({ done, total, cached }) => stdout.write(`segment ${done}/${total} done${cached ? ' (cached)' : ''}\n`),
    }),
  );
  const cacheNote = result.cachedSegments ? `, ${result.cachedSegments} cached` : '';
  stdout.write(`rendered ${result.frames} frames in ${result.seconds.toFixed(1)} s (${result.raster}, ${result.workers} workers${cacheNote}): ${result.out}\n`);
  return 0;
});
