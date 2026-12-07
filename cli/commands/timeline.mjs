// `scenedesk timeline <film>`: timeline.json from the voice (and mix/voice.wav for the preview). Lines without
// word times from their provider are aligned with speech recognition. `--estimate` makes a draft from reading
// speed before any voice exists, so shots can be laid out and previewed early.
import { makeTimeline } from '../../audio/timeline.mjs';
import { hookCheck } from '../../checks/hook.mjs';
import { writeCheck } from '../../lib/checks.mjs';
import { loadFilm } from '../../lib/film.mjs';
import { command, UsageError } from '../command.mjs';

const USAGE = 'usage: scenedesk timeline <film> [--estimate] [--model small|medium]';

export const run = command('timeline', USAGE, { positionals: [1, 1], options: { estimate: { type: 'boolean' }, model: { type: 'string' } } }, async ({ values, positionals }, { stdout }) => {
  if (values.model && !['small', 'medium'].includes(values.model)) throw new UsageError('--model must be small or medium');
  const timeline = await makeTimeline(loadFilm(positionals[0]), { estimate: values.estimate, model: values.model, onProgress: (t) => stdout.write(`${t}\n`) });
  stdout.write(`timeline: ${timeline.lines.length} lines, ${timeline.duration.toFixed(2)} s${timeline.draft ? ' (draft from reading speed)' : ''}\n`);
  const film = loadFilm(positionals[0]);
  const hook = hookCheck(film);
  await writeCheck(film.dir, hook);
  stdout.write(`hook: ${hook.summary}\n`);
  return hook.status === 'fail' ? 1 : 0;
});
