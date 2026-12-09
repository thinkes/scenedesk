// `scenedesk cover <film> [--preset 9:16]`: the cover in each of the film's formats (out/cover-<format>.png), then
// the cover check.
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { coverProblems } from '../../checks/cover.mjs';
import { renderStill } from '../../engine/render/still.mjs';
import { loadFilm } from '../../lib/film.mjs';
import { command, UsageError } from '../command.mjs';

const USAGE = 'usage: scenedesk cover <film> [--preset 16:9|9:16|1:1]';

export const summary = "the cover in each of the film's formats";

export const run = command('cover', USAGE, { positionals: [1, 1], options: { preset: { type: 'string' } } }, async ({ values, positionals }, { stdout }) => {
  const film = loadFilm(positionals[0]);
  if (!existsSync(join(film.dir, 'cover.js'))) throw new UsageError('the film has no cover.js');
  if (!existsSync(join(film.dir, 'cover.html'))) {
    const { readFileSync } = await import('node:fs');
    writeFileSync(join(film.dir, 'cover.html'), readFileSync(join(film.dir, 'index.html'), 'utf8').replace('./film.js', './cover.js'));
  }
  const formats = values.preset ? [values.preset] : film.settings.presets?.length ? film.settings.presets : [film.json.preset];
  let bad = 0;
  for (const preset of formats) {
    const still = await renderStill(film, { preset });
    const problems = coverProblems(still);
    bad += problems.length;
    stdout.write(`${still.file}${problems.length ? `\n  ${problems.join('\n  ')}` : ''}\n`);
  }
  return bad ? 1 : 0;
});
