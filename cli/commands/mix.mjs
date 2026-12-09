// `scenedesk mix <film> [--animatic]`: the four stems and the premaster (mix/premaster.wav), or with --animatic
// the voice, beds and music only (mix/preview.wav), for the animatic gate.
import { mix } from '../../audio/mix.mjs';
import { loadFilm } from '../../lib/film.mjs';
import { command } from '../command.mjs';

const USAGE = 'usage: scenedesk mix <film> [--animatic]';

export const summary = 'the four stems and the premaster, or a quick animatic mix';

export const run = command('mix', USAGE, { positionals: [1, 1], options: { animatic: { type: 'boolean' } } }, async ({ values, positionals }, { stdout }) => {
  const film = loadFilm(positionals[0]);
  const result = await mix(film, { animatic: values.animatic });
  if (result.note) stdout.write(`note: ${result.note}\n`);
  stdout.write(`foley ${result.foley} sounds, beds ${result.beds}, music ${result.music} cue(s)\n`);
  if (result.music === 0) stdout.write('no music: `scenedesk music compose <film>` writes a score to the timeline\n');
  stdout.write(`${result.out}\n`);
  return 0;
});
