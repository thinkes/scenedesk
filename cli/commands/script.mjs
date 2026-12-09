// `scenedesk script <film> [check|print]`: check script.json, with notes on its craft, and write review/script.md,
// the copy a person reads at gate 1.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { loadFilm } from '../../lib/film.mjs';
import { loadScript, printScript, scriptNotes } from '../../lib/script.mjs';
import { command, UsageError } from '../command.mjs';

const USAGE = 'usage: scenedesk script <film> [check|print]';

export const summary = 'check script.json and its craft, and print it for a person to read';

export const run = command('script', USAGE, { positionals: [1, 2] }, async ({ positionals }, { stdout }) => {
  const [dir, action = 'print'] = positionals;
  const film = existsSync(join(dir, 'film.json')) ? loadFilm(dir) : null;
  const script = loadScript(join(dir, 'script.json'), { voices: film ? film.settings.voices ?? {} : undefined });
  const genre = film?.settings.genre;
  if (action === 'check') {
    stdout.write(`script.json is valid: ${script.lines.length} lines\n`);
    const notes = scriptNotes(script, { genre });
    for (const n of notes) stdout.write(`! ${(n.line ?? 'film').padEnd(6)} ${n.kind.padEnd(9)} ${n.message}\n`);
    if (notes.length) stdout.write(`${notes.length} note(s) on the craft, for the writer to weigh (docs/directing.md § The narration pre-check)\n`);
    return 0;
  }
  if (action !== 'print') throw new UsageError(`unknown action '${action}'`);
  stdout.write(`wrote ${await printScript(dir, script, { genre })}\n`);
  return 0;
});
