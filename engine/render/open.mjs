// Open a film's page for a check or a still: its server, a browser in the film's raster mode, the page, ready.
import { loadFilm } from '../../lib/film.mjs';
import { subsetFonts } from '../../lib/fonts.mjs';
import { launchBrowser, newFilmPage, waitForFilm } from './browser.mjs';
import { filmServer, pageSettings } from './page-settings.mjs';

/**
 * Run `fn(page, settings)` with the film's page open and ready, then close everything.
 * @template T
 * @param {string} filmDir
 * @param {(page: import('playwright-core').Page, settings: object) => Promise<T>} fn
 * @param {{ raster?: 'gpu' | 'software', readyTimeoutMs?: number, page?: string, preset?: string }} [options] page: the
 *   page to open (cover.html for the cover); preset: another of the film's formats. raster: the film's locked raster mode by
 *   default, else software (which every machine has)
 * @returns {Promise<T>}
 */
export async function withFilmPage(filmDir, fn, { raster, readyTimeoutMs = 60000, page: pageFile = 'index.html', preset } = {}) {
  const film = loadFilm(filmDir);
  const mode = raster ?? film.json.raster ?? 'software';
  // the page loads the film's font subsets: make them hold what the film draws now (kept as they are when they do).
  // Without the Python environment or the font files they cannot be made: the page then draws with the subsets made
  // before (or the whole fonts), and `scenedesk render`, which needs them, says what is missing
  await subsetFonts(film).catch((err) => {
    process.stderr.write(`fonts: not subset again (${String(err?.message ?? err).split('\n')[0]}); drawing with the fonts already there\n`);
  });
  const server = await filmServer(film.dir);
  let browser;
  try {
    const settings = await pageSettings(film.dir, { preset });
    ({ browser } = await launchBrowser(mode));
    const page = await newFilmPage(browser, { url: server.url, size: settings.size, raster: mode, seed: settings.seed });
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await page.goto(`${server.url}/${pageFile}${preset ? `?preset=${encodeURIComponent(preset)}` : ''}`);
    try {
      await waitForFilm(page, { timeout: readyTimeoutMs });
      await page.evaluate(() => window.film.ready);
    } catch (err) {
      throw new Error(`the film page did not get ready: ${errors[0] ?? err.message}`);
    }
    return await fn(page, settings);
  } finally {
    await browser?.close().catch(() => {});
    await server.close();
  }
}

/** The page's on-screen text at t: [{ id, text, box, role, family, size }]. */
export const textsAt = (page, t) => page.evaluate((s) => {
  window.__scenedesk.setTime(s * 1000);
  return window.film.texts(s);
}, t);
