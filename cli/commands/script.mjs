// `scenedesk script <film> [check|print]`: check script.json, and write review/script.md, the copy a person
// reads at gate 1.
import { join } from 'node:path';
import { loadScript, printScript } from '../../lib/script.mjs';
import { command, UsageError } from '../command.mjs';

const USAGE = 'usage: scenedesk script <film> [check|print]';

export const run = command('script', USAGE, { positionals: [1, 2] }, async ({ positionals }, { stdout }) => {
  const [dir, action = 'print'] = positionals;
  const script = loadScript(join(dir, 'script.json'));
  if (action === 'check') {
    stdout.write(`script.json is valid: ${script.lines.length} lines\n`);
    return 0;
  }
  if (action !== 'print') throw new UsageError(`unknown action '${action}'`);
  stdout.write(`wrote ${await printScript(dir, script)}\n`);
  return 0;
});
