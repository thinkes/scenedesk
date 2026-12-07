// Stills: a page of the film drawn at one moment and saved as a PNG (the cover in each format).
import { mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { loadFilm } from '../../lib/film.mjs';
import { withFilmPage } from './open.mjs';

export const coverName = (preset) => `cover-${String(preset).replace(':', 'x')}.png`;

/**
 * @param {object} film from loadFilm()
 * @param {{ page?: string, preset?: string, t?: number, out?: string, raster?: string }} [options]
 * @returns {Promise<{ file: string, texts: object[], size: { w: number, h: number }, safe: object }>}
 */
export async function renderStill(film, { page = 'cover.html', preset, t = 0, out, raster } = {}) {
  const format = preset ?? film.json.preset;
  const file = out ?? join(film.dir, 'out', coverName(format));
  await mkdir(dirname(file), { recursive: true });
  return withFilmPage(film.dir, async (p, settings) => {
    const texts = await p.evaluate((time) => {
      window.__scenedesk.setTime(time * 1000);
      return window.film.texts(time);
    }, t);
    await p.evaluate((time) => window.film.render(time), t);
    await p.screenshot({ path: file, type: 'png' });
    return { file, texts, size: settings.size, safe: settings.safe, preset: format };
  }, { page, preset: format, raster });
}

/** Every format's cover: the profile's formats (settings.presets), else the film's own. */
export async function renderCovers(filmDir, { raster } = {}) {
  const film = loadFilm(filmDir);
  const formats = film.settings.presets?.length ? film.settings.presets : [film.json.preset];
  const out = [];
  for (const preset of formats) out.push(await renderStill(film, { preset, raster }));
  return out;
}
