// Estimate first (§6.8): before a long render, time a few frames on one worker and report how long the whole
// film will take.
import { loadFilm } from '../../lib/film.mjs';
import { launchBrowser, newFilmPage, waitForFilm } from './browser.mjs';
import { frameCapturer } from './capture.mjs';
import { filmServer } from './page-settings.mjs';

/**
 * @param {string} filmDir
 * @param {{ workers: number, raster: 'gpu' | 'software', sample?: number }} options
 * @returns {Promise<{ perFrameMs: number, frames: number, seconds: number }>}
 */
export async function estimateRender(filmDir, { workers, raster, sample = 12 }) {
  const film = loadFilm(filmDir);
  const server = await filmServer(film.dir);
  const { browser } = await launchBrowser(raster);
  try {
    const settings = await (await fetch(`${server.url}/@settings`)).json();
    const page = await newFilmPage(browser, { url: server.url, size: settings.size, raster, seed: settings.seed });
    await page.goto(`${server.url}/index.html`);
    await waitForFilm(page, { timeout: 60000 });
    const info = await page.evaluate(async () => {
      await window.film.ready;
      return { duration: film.duration, fps: film.fps };
    });
    const frames = Math.round(info.duration * info.fps);
    const capturer = await frameCapturer(page);
    const times = Array.from({ length: sample }, (_, i) => ((i + 0.5) / sample) * info.duration);
    await capturer.capture(times[0]);
    await capturer.capture(times[1 % sample]);
    const started = performance.now();
    for (const t of times) await capturer.capture(t);
    const perFrameMs = (performance.now() - started) / sample;
    await capturer.detach();
    return { perFrameMs, frames, seconds: (frames * perFrameMs) / 1000 / workers / 0.85 };
  } finally {
    await browser.close();
    await server.close();
  }
}

/** "~3 min 20 s" */
export function formatSeconds(seconds) {
  const s = Math.max(1, Math.round(seconds));
  const m = Math.floor(s / 60);
  return m > 0 ? `~${m} min ${s % 60} s` : `~${s} s`;
}
