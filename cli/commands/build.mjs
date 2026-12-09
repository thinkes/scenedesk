// `scenedesk build <film> [--offline]`: timeline, render, mix, master, subtitles, covers and checks, from the
// cached voice and pictures (it never makes or buys any). Offline, it stops before any network call, naming the
// first line or picture that is not cached. A film's build.sh runs this.
import { build } from '../../lib/deliver.mjs';
import { command, withSignals } from '../command.mjs';

const USAGE = 'usage: scenedesk build <film> [--offline] [--raster gpu|software]';

export const summary = 'timeline, render, mix, master, subtitles, covers and checks in one go';

export const run = command('build', USAGE, { positionals: [1, 1], options: { offline: { type: 'boolean' }, raster: { type: 'string' } } }, async ({ values, positionals }, { stdout }) => {
  const r = await withSignals((signal) => build(positionals[0], { offline: values.offline, raster: values.raster, signal, onStep: (s) => stdout.write(`${s}…\n`) }));
  for (const c of r.results) if (c.status !== 'pass') stdout.write(`${c.status === 'fail' ? '✗' : c.status === 'warn' ? '!' : '·'} ${c.name}: ${c.summary}\n`);
  stdout.write(r.failed.length ? `built, but ${r.failed.length} check(s) failed\n` : 'built; every check passes or warns\n');
  return r.failed.length ? 1 : 0;
});
