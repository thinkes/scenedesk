// Build a film's storyboard from its page: the glue between the page's facts and lib/storyboard.mjs.
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { resolveAnchor } from '../runtime/anchors.js';
import { musicRanges, pageStoryboardFacts, storyboardRows, writeStoryboard } from '../../lib/storyboard.mjs';
import { withFilmPage } from './open.mjs';

/**
 * Write review/storyboard.md and review/storyboard.json for a loaded film; with `stills`, a frame from the middle of
 * every shot too (review/storyboard/<shot>.png), shown in the document.
 * @returns {Promise<{ file: string, board: { rows: object[], summary: object } }>}
 */
export async function makeStoryboard(film, { stills = false, raster } = {}) {
  if (!film.timeline) throw new Error('the film has no timeline yet: run `scenedesk timeline` first');
  const pictures = {};
  const facts = await withFilmPage(film.dir, async (page) => {
    const got = await page.evaluate(pageStoryboardFacts);
    if (stills) {
      await mkdir(join(film.dir, 'review', 'storyboard'), { recursive: true });
      for (const s of got.shots) {
        await page.evaluate((time) => {
          window.__scenedesk.setTime(time * 1000);
          window.film.render(time);
        }, (s.start + s.end) / 2);
        await page.screenshot({ path: join(film.dir, 'review', 'storyboard', `${s.id}.png`), type: 'png' });
        pictures[s.id] = `storyboard/${s.id}.png`;
      }
    }
    return got;
  }, { raster });
  const music = musicRanges(film, (spec) => (typeof spec === 'number' ? spec : resolveAnchor(spec, film.timeline)));
  const board = storyboardRows({ ...facts, timeline: film.timeline, script: film.script, music });
  return { file: await writeStoryboard(film, board, { stills: pictures }), board };
}
