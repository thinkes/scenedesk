// `scenedesk status <film> [--json]`: where a film stands, stage by stage, and the one step that comes next. It
// reads the film's folder and changes nothing.
import { filmStatus } from '../../lib/status.mjs';
import { command } from '../command.mjs';

const USAGE = 'usage: scenedesk status <film> [--json]';

export const summary = 'show where a film stands, stage by stage, and the step that comes next';

export const run = command('status', USAGE, { positionals: [1, 1], options: { json: { type: 'boolean' } } }, async ({ values, positionals }, { stdout }) => {
  const status = filmStatus(positionals[0]);
  if (values.json) {
    stdout.write(`${JSON.stringify(status, null, 2)}\n`);
    return 0;
  }
  const { film } = status;
  stdout.write(`${film.dir}: ${film.genre} in ${film.style}, ${film.language}${status.gated ? ', gated' : ''}\n`);
  for (const s of status.stages) {
    const mark = s.done ? (s.optional ? '·' : '✓') : '✗';
    stdout.write(`  ${mark} ${s.n} ${s.name.padEnd(19)} ${s.detail}\n`);
  }
  stdout.write(`next: ${status.next}\n`);
  return 0;
});
