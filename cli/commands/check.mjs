// `scenedesk check <film> [--only a,b,…]`: every check of a film (or some), each result written to review/checks/;
// exit 1 when one fails. `scenedesk check --repo`: the repository's checks (size, private terms, the library, licence).
import { FILM_CHECKS, REPO_CHECKS, repoCheck, runChecks } from '../../checks/index.mjs';
import { loadFilm } from '../../lib/film.mjs';
import { command, UsageError } from '../command.mjs';

const USAGE = `usage: scenedesk check <film> [--only ${FILM_CHECKS.join(',')}]
       scenedesk check --repo`;
const mark = { pass: '✓', warn: '!', fail: '✗', info: '·' };

export const summary = "run a film's checks (or the repository's, with --repo)";

export const run = command('check', USAGE, { positionals: [0, 1], options: { only: { type: 'string' }, repo: { type: 'boolean' } } }, async ({ values, positionals }, { stdout }) => {
  let results;
  if (values.repo) {
    results = [];
    for (const name of REPO_CHECKS) {
      const r = await repoCheck(name);
      results.push(r);
      stdout.write(`${mark[r.status]} ${r.name.padEnd(12)} ${r.summary}\n`);
    }
  } else {
    if (!positionals[0]) throw new UsageError('say which film, or --repo');
    const film = loadFilm(positionals[0]);
    const names = values.only ? values.only.split(',').map((s) => s.trim()).filter(Boolean) : undefined;
    results = await runChecks(film, names, { onResult: (r) => stdout.write(`${mark[r.status]} ${r.name.padEnd(12)} ${r.summary}\n`) });
  }
  const failed = results.filter((r) => r.status === 'fail');
  stdout.write(failed.length ? `${failed.length} check(s) failed: ${failed.map((r) => r.name).join(', ')}\n` : 'no check failed\n');
  return failed.length ? 1 : 0;
});
