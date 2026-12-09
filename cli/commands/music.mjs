// `scenedesk music`: the film's music.
//   scenedesk music moods                       the moods a score can be composed in
//   scenedesk music compose <film> [--mood m] [--world w] [--seed n] [--gain dB]
//                                             compose an original score to the timeline (music/score.wav), CC0
//   scenedesk music add <film> <file> --title … --author … --licence … --why … --meaning …
//                     [--url …] [--attribution …] [--from a] [--to a] [--at a] [--gain dB] [--id name]
//                                             use a licensed track you bring
//   scenedesk music list <film>                 the film's cues and their licences
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { MOODS, WORLDS } from '../../audio/compose.mjs';
import { addMusic, composeScore } from '../../audio/music.mjs';
import { loadFilm } from '../../lib/film.mjs';
import { command, UsageError } from '../command.mjs';

const USAGE = `usage: scenedesk music moods
       scenedesk music compose <film> [--mood ${Object.keys(MOODS).join('|')}] [--world ${Object.keys(WORLDS).join('|')}] [--seed N] [--gain dB]
       scenedesk music add <film> <file> --title T --author A --licence L --why W --meaning M [--url U] [--attribution A] [--from a] [--to a] [--at a] [--gain dB] [--id name]
       scenedesk music list <film>`;

const options = {
  mood: { type: 'string' }, world: { type: 'string' }, seed: { type: 'string' }, gain: { type: 'string' }, title: { type: 'string' }, author: { type: 'string' },
  licence: { type: 'string' }, url: { type: 'string' }, attribution: { type: 'string' }, from: { type: 'string' }, to: { type: 'string' },
  at: { type: 'string' }, id: { type: 'string' }, why: { type: 'string' }, meaning: { type: 'string' },
};

const numberOf = (v, name) => {
  if (v === undefined) return undefined;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new UsageError(`--${name} must be a number`);
  return n;
};

export const summary = "list moods and worlds, and compose the film's music";

export const run = command('music', USAGE, { positionals: [1, 3], options }, async ({ values, positionals }, { stdout }) => {
  const [sub, filmDir, file] = positionals;
  if (sub === 'moods') {
    for (const [name, m] of Object.entries(MOODS)) stdout.write(`${name.padEnd(8)} ${m.note}\n`);
    stdout.write('\nSound worlds (--world):\n');
    for (const [name, note] of Object.entries(WORLDS)) stdout.write(`${name.padEnd(16)} ${note}\n`);
    return 0;
  }
  if (!filmDir) throw new UsageError('say which film');
  const film = loadFilm(filmDir);
  if (sub === 'compose') {
    const { file: out, cue } = await composeScore(film, { mood: values.mood, world: values.world, seed: numberOf(values.seed, 'seed'), gainDb: numberOf(values.gain, 'gain') });
    stdout.write(`composed ${cue.composed.mood} (${cue.composed.world}) score: ${out}\n`);
    for (const p of cue.composed.plan) stdout.write(`  ${p.section.padEnd(8)} ${p.from.toFixed(1)}–${p.to.toFixed(1)} s  lead ${p.lead}\n`);
    stdout.write('licence: CC0 (composed in code for this film)\n');
    return 0;
  }
  if (sub === 'add') {
    if (!file) throw new UsageError('say which audio file to add');
    const src = file.startsWith('user:') ? file : resolve(file);
    const { file: out, cue } = await addMusic(film, src, {
      id: values.id, title: values.title, author: values.author, licence: values.licence, url: values.url, attribution: values.attribution,
      from: values.from, to: values.to, at: values.at, gainDb: numberOf(values.gain, 'gain'), why: values.why, meaning: values.meaning,
    });
    stdout.write(`added ${cue.id}: ${out}\n`);
    return 0;
  }
  if (sub === 'list') {
    const cuesFile = join(film.dir, 'music', 'cues.json');
    if (!existsSync(cuesFile)) {
      stdout.write('no music yet: `scenedesk music compose <film>` writes a score\n');
      return 0;
    }
    const licences = JSON.parse(readFileSync(join(film.dir, 'music', 'licenses.json'), 'utf8'));
    for (const c of JSON.parse(readFileSync(cuesFile, 'utf8'))) {
      const l = licences[c.file] ?? {};
      stdout.write(`${c.id}  ${c.file}  ${c.from} → ${c.to}  ${c.gainDb ?? -8} dB  ${l.licence ?? 'NO LICENCE'}  ${l.author ?? ''}\n  why: ${c.why}\n`);
    }
    return 0;
  }
  throw new UsageError(`unknown subcommand '${sub}'`);
});
