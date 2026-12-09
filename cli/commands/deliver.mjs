// `scenedesk deliver <film>`: credits, subtitles and covers, every check (delivery stops on a failure), then the
// package in out/ and build.sh. In one-sentence mode it ends by saying that no person has watched or listened.
import { deliver } from '../../lib/deliver.mjs';
import { command } from '../command.mjs';

const USAGE = 'usage: scenedesk deliver <film> [--raster gpu|software]';

export const summary = 'credits, subtitles, covers and every check, then the out/ package';

export const run = command('deliver', USAGE, { positionals: [1, 1], options: { raster: { type: 'string' } } }, async ({ values, positionals }, { stdout }) => {
  try {
    const r = await deliver(positionals[0], { raster: values.raster, onStep: (s) => stdout.write(`${s}…\n`) });
    for (const c of r.results.filter((x) => x.status === 'warn')) stdout.write(`warning: ${c.name}: ${c.summary}\n`);
    for (const f of r.files) stdout.write(`${f}\n`);
    stdout.write(`${r.lastLine}\n`);
    return 0;
  } catch (err) {
    if (!err.results) throw err;
    for (const c of err.results.filter((x) => x.status === 'fail')) stdout.write(`✗ ${c.name}: ${c.summary}\n`);
    stdout.write('Fix these, then deliver again.\n');
    return 1;
  }
});
