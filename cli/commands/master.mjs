// `scenedesk master <film>`: the premaster brought to the delivery loudness (−14 LUFS integrated, true peak at
// most −1 dBTP unless the film says otherwise), measured before and after; then, when the picture has been
// rendered, the finished film: the picture copied as it is, with the master as AAC (out/film.mp4).
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { master, masterAndMux } from '../../audio/master.mjs';
import { loadFilm } from '../../lib/film.mjs';
import { command } from '../command.mjs';

const USAGE = 'usage: scenedesk master <film> [--no-mux]';
const f = (n) => (Number.isFinite(n) ? n.toFixed(1) : String(n));

export const summary = 'bring the premaster to delivery loudness and mux the film';

export const run = command('master', USAGE, { positionals: [1, 1], options: { 'no-mux': { type: 'boolean' } } }, async ({ values, positionals }, { stdout }) => {
  const film = loadFilm(positionals[0]);
  const say = (r) => stdout.write(`premaster ${f(r.before.integrated)} LUFS, ${f(r.before.truePeak)} dBTP → master ${f(r.after.integrated)} LUFS, ${f(r.after.truePeak)} dBTP (gain ${f(r.gainDb)} dB${r.limited ? ', limited' : ''})\n${r.out}\n`);
  const picture = join(film.dir, 'out', 'picture.mp4');
  if (values['no-mux'] || !existsSync(picture)) {
    say(await master(film));
    if (!values['no-mux']) stdout.write('no picture yet: `scenedesk render <film>`, then `scenedesk master <film>` again\n');
    return 0;
  }
  const r = await masterAndMux(film, { picture, out: join(film.dir, 'out', 'film.mp4'), comment: film.settings.labels?.aiGenerated });
  say(r.master);
  stdout.write(`${r.out} (true peak ${f(r.truePeak)} dBTP after encoding${r.tries > 1 ? `, mastered ${r.tries} times` : ''})\n`);
  return 0;
});
