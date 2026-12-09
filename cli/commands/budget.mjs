// `scenedesk budget --voice <n> --images <n> [--currency USD] [--film <dir>]`: the per-film budget one-sentence mode
// may spend without asking, saved to <user data>/settings.json for every later film (and confirmed in one film's
// film.json with --film). `scenedesk budget` alone shows it.
import { resolve } from 'node:path';
import { saveUserBudget, userSettings } from '../../lib/express.mjs';
import { command, UsageError } from '../command.mjs';

const USAGE = 'usage: scenedesk budget [--voice <n> --images <n>] [--currency USD] [--film <dir>]';

export const summary = 'show or save the per-film budget one-sentence mode may spend';

export const run = command('budget', USAGE, { positionals: [0, 0], options: { voice: { type: 'string' }, images: { type: 'string' }, currency: { type: 'string' }, film: { type: 'string' } } }, async ({ values }, { stdout }) => {
  if (values.voice === undefined && values.images === undefined) {
    const b = userSettings().budget;
    stdout.write(b ? `per-film budget: voice ${b.voice} ${b.currency}, pictures ${b.images} ${b.currency}\n` : 'no budget set: one-sentence mode will ask before it spends anything\n');
    return 0;
  }
  if (values.voice === undefined || values.images === undefined) throw new UsageError('give both --voice and --images (0 is fine)');
  const b = saveUserBudget({ voice: Number(values.voice), images: Number(values.images), currency: values.currency ?? 'USD' }, { filmDir: values.film ? resolve(values.film) : undefined });
  stdout.write(`per-film budget saved: voice ${b.voice} ${b.currency}, pictures ${b.images} ${b.currency}\n`);
  return 0;
});
