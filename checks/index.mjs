// The check runner: `scenedesk check <film>` runs every check of a film, gathering the page facts once, writes each
// result to review/checks/ and review/checks.md, and fails when any check fails. `scenedesk check --repo` runs the
// repository's checks (size, private terms, the library, licence hygiene).
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { withFilmPage } from '../engine/render/open.mjs';
import { writeCheck } from '../lib/checks.mjs';
import { libRoot } from '../lib/home.mjs';
import { subtitlesCheck } from './subtitles.mjs';
import { collectFacts } from './facts.mjs';

export const FILM_CHECKS = ['render', 'hook', 'story', 'subtitles', 'loudness', 'speech', 'reading', 'layout', 'black', 'stillness', 'colour', 'credits', 'images', 'reconstruction', 'framing', 'eye-trace', 'camera', 'transitions', 'sound', 'contrast', 'flashes', 'cover'];
export const REPO_CHECKS = ['size', 'private', 'library', 'licence'];
const ON_PAGE = new Set(['reading', 'layout', 'credits', 'reconstruction', 'framing', 'eye-trace', 'camera', 'transitions', 'contrast', 'subtitles']);
const BESIDE = 'speech';

const load = async (name) => {
  const file = join(libRoot(), 'checks', `${name}.mjs`);
  if (!existsSync(file)) return null;
  return import(pathToFileURL(file).href);
};

/**
 * @param {object} film from loadFilm()
 * @param {string[]} [names]
 * @param {{ write?: boolean, onResult?: (r: object) => void }} [options]
 * @returns {Promise<object[]>}
 */
export async function runChecks(film, names = FILM_CHECKS, { write = true, onResult } = {}) {
  for (const n of names) if (!FILM_CHECKS.includes(n)) throw new Error(`there is no check called '${n}'; there are ${FILM_CHECKS.join(', ')}`);
  const results = [];
  const done = async (r) => {
    results.push(r);
    if (write) await writeCheck(film.dir, r);
    onResult?.(r);
  };
  // The speech check transcribes the mix in its own Python process, and is the slowest by far: it runs beside the
  // others, which share nothing with it. Its outcome is kept, never left as a rejection no one is waiting for.
  const aside = names.includes(BESIDE) ? load(BESIDE).then((m) => m?.run(film, {})).then((r) => ({ r }), (err) => ({ err })) : null;
  const onPage = names.filter((n) => ON_PAGE.has(n));
  if (onPage.length && film.timeline && existsSync(join(film.dir, 'film.js'))) {
    await withFilmPage(film.dir, async (page) => {
      const facts = await collectFacts(page);
      for (const name of onPage) {
        if (name === 'subtitles') await done(await subtitlesCheck(film, { page }));
        else await done(await (await load(name)).run(film, { page, facts }));
      }
    });
  } else for (const name of onPage) await done({ name, status: 'info', summary: 'the film has no page yet (film.js and a timeline)', items: [] });
  for (const name of names.filter((n) => !ON_PAGE.has(n) && n !== BESIDE)) {
    const mod = await load(name);
    if (!mod) continue;
    await done(await mod.run(film, {}));
  }
  if (aside) {
    const { r, err } = await aside;
    if (err) throw err;
    if (r) await done(r);
  }
  const order = (r) => names.indexOf(r.name);
  return results.sort((a, b) => order(a) - order(b));
}

/** A repository check by name. */
export async function repoCheck(name, options) {
  if (!REPO_CHECKS.includes(name)) throw new Error(`there is no repository check called '${name}'; there are ${REPO_CHECKS.join(', ')}`);
  return (await load(name)).run(options);
}
