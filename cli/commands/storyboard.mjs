// `scenedesk storyboard <film> [--stills]`: the shot list (分镜表) a person reads at the animatic gate: review/storyboard.md
// and review/storyboard.json, built from what the film page says about its shots. With --stills, a frame from the
// middle of every shot is written to review/storyboard/ and shown in the document.
import { makeStoryboard } from '../../engine/render/storyboard.mjs';
import { loadFilm } from '../../lib/film.mjs';
import { command, UsageError } from '../command.mjs';

const USAGE = 'usage: scenedesk storyboard <film> [--stills] [--contact <seconds>] [--raster gpu|software]';

export const summary = 'the shot list and contact sheet a person reads at the animatic gate';

export const run = command('storyboard', USAGE, { positionals: [1, 1], options: { stills: { type: 'boolean' }, contact: { type: 'string' }, raster: { type: 'string' } } }, async ({ values, positionals }, { stdout }) => {
  if (values.raster && !['gpu', 'software'].includes(values.raster)) throw new UsageError('--raster must be gpu or software');
  let contact;
  if (values.contact !== undefined) {
    contact = Number(values.contact);
    if (!Number.isFinite(contact) || contact <= 0) throw new UsageError('--contact must be a positive number of seconds');
  }
  const { file, board, contactFile, contactFrames } = await makeStoryboard(loadFilm(positionals[0]), { stills: Boolean(values.stills), contact, raster: values.raster });
  const { summary } = board;
  stdout.write(`wrote ${file}\n${summary.shots} shots, ${summary.meanShot} s on average, ${summary.transitions} transition(s)\n`);
  if (contactFile) stdout.write(`contact sheet: ${contactFile} (${contactFrames} frames)\n`);
  if (summary.unreasoned.length) stdout.write(`note: camera moves with no reason: ${summary.unreasoned.join(', ')}\n`);
  return 0;
});
