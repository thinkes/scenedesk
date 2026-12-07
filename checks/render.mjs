// The render check: the pre-render checks of §6.8, run in the film's raster mode.
import { detectRaster } from '../engine/render/browser.mjs';
import { prerenderChecks } from '../engine/render/prerender.mjs';

/** @param {import('../lib/film.mjs').Film} film */
export async function run(film) {
  const raster = film.json.raster ?? (await detectRaster()).raster;
  return prerenderChecks(film.dir, { raster });
}
