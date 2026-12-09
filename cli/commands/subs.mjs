// `scenedesk subs <film>`: the subtitle cues from the timeline, written as subtitles/<language>.srt, then the
// subtitles check. With burned-in subtitles the check opens the film's page to compare what it shows.
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { filmCues, subtitlesCheck } from '../../checks/subtitles.mjs';
import { writeSrt } from '../../engine/subtitles/srt.mjs';
import { writeCheck } from '../../lib/checks.mjs';
import { loadFilm } from '../../lib/film.mjs';
import { command } from '../command.mjs';

const USAGE = 'usage: scenedesk subs <film> [--no-check]';

export const summary = 'the subtitle cues, written as SRT';

export const run = command('subs', USAGE, { positionals: [1, 1], options: { 'no-check': { type: 'boolean' } } }, async ({ values, positionals }, { stdout }) => {
  const film = loadFilm(positionals[0]);
  if (!film.timeline) throw new Error('the film has no timeline yet: run `scenedesk timeline` first');
  const cues = filmCues(film);
  await mkdir(join(film.dir, 'subtitles'), { recursive: true });
  const file = writeSrt(join(film.dir, 'subtitles', `${film.json.language}.srt`), cues);
  stdout.write(`subtitles: ${cues.length} cues → ${file}\n`);
  if (values['no-check']) return 0;
  const result = await subtitlesCheck(film);
  await writeCheck(film.dir, result);
  stdout.write(`check: ${result.status} — ${result.summary}\n`);
  for (const item of result.items.slice(0, 10)) stdout.write(`  cue ${item.cue}: ${item.problem}${item.text ? ` (${JSON.stringify(item.text)})` : ''}\n`);
  return result.status === 'fail' ? 1 : 0;
});
