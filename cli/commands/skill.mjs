// `scenedesk skill [status|install|uninstall] [--for agents|claude|all] [--project <dir>] [--refresh] [--force] [--json]`:
// the thin skill entries that let an agent host use this library (see lib/skills.mjs and skill/README.md).
//
//   status     where each entry is installed, and whether the copy is current (the default)
//   install    copy the entries into the user's skill folders, or a project's with --project; with --refresh, only
//              bring up to date the entries that are already installed (what `bootstrap.sh update` runs)
//   uninstall  remove scenedesk's entries; anything else in their place is left alone
import { resolve } from 'node:path';
import { libRoot } from '../../lib/home.mjs';
import { bootstrapDrift, defaultEntries, ensureLibrary, ENTRIES, entryStatus, installEntry, pickEntries, uninstallEntry, userHome } from '../../lib/skills.mjs';
import { command, UsageError } from '../command.mjs';

const USAGE = 'usage: scenedesk skill [status|install|uninstall] [--for agents|claude|all] [--project <dir>] [--refresh] [--force] [--json]';
const ACTIONS = ['status', 'install', 'uninstall'];
const SAYS = {
  missing: 'not installed',
  current: 'current',
  linked: 'linked to this library (always current)',
  stale: 'out of date',
  foreign: 'something else is there',
};

export const summary = 'install, refresh and remove the agent skill entries';

export const run = command(
  'skill',
  USAGE,
  {
    positionals: [0, 1],
    options: { for: { type: 'string' }, project: { type: 'string' }, refresh: { type: 'boolean' }, force: { type: 'boolean' }, json: { type: 'boolean' } },
  },
  async ({ values, positionals }, { stdout, stderr }) => {
    const action = positionals[0] ?? 'status';
    if (!ACTIONS.includes(action)) throw new UsageError(`unknown action '${action}'; there are ${ACTIONS.join(', ')}`);
    if (values.refresh && action !== 'install') throw new UsageError('--refresh goes with install');
    if (values.refresh && values.force) throw new UsageError('--refresh never replaces what is not a scenedesk entry; leave out --force');
    const libDir = libRoot();
    const base = values.project ? resolve(values.project) : userHome();
    const scope = values.project ? `project ${base}` : 'user';
    let entries;
    try {
      entries = values.for ? pickEntries(values.for) : action === 'install' && !values.refresh ? defaultEntries(base) : [...ENTRIES];
    } catch (err) {
      throw new UsageError(err.message);
    }
    const print = (rows, line) => stdout.write(values.json ? `${JSON.stringify({ scope, base, action, entries: rows }, null, 2)}\n` : rows.map(line).join(''));

    if (action === 'status') {
      const rows = entries.map((e) => entryStatus(e, { base, libDir }));
      print(rows, (r) => `${r.id.padEnd(7)} ${SAYS[r.state].padEnd(24)} ${r.path}${r.differs ? `  (differs: ${r.differs.join(', ')})` : ''}\n`);
      const drift = bootstrapDrift(libDir);
      if (drift.length) stderr.write(`warning: these copies differ from skill/bootstrap.sh: ${drift.join(', ')}\n`);
      if (!values.json && rows.some((r) => r.state === 'stale')) stdout.write('run `scenedesk skill install --refresh` to bring the stale entries up to date\n');
      return 0;
    }

    if (action === 'install') {
      const drift = bootstrapDrift(libDir);
      if (drift.length) throw new Error(`these copies differ from skill/bootstrap.sh, so the entries disagree: ${drift.join(', ')}; copy skill/bootstrap.sh over them first`);
      const chosen = values.refresh ? entries.filter((e) => ['current', 'stale'].includes(entryStatus(e, { base, libDir }).state)) : entries;
      const rows = chosen.map((e) => installEntry(e, { base, libDir, force: values.force }));
      print(rows, (r) => `${r.id.padEnd(7)} ${r.action.padEnd(9)} ${r.path}${r.reason ? `  (${r.reason})` : ''}\n`);
      if (!values.refresh && rows.some((r) => ['installed', 'updated', 'unchanged'].includes(r.action))) {
        // the entries look for the library in <user data>/lib: make sure they find one
        const lib = ensureLibrary({ libDir });
        const note = lib.state === 'linked' ? `linked ${lib.path} to this library, where the entries look for it`
          : lib.state === 'other' ? `the entries will use the library at ${lib.path}${lib.target ? ` (${lib.target})` : ''}, not this one`
          : null;
        if (note) (values.json ? stderr : stdout).write(`${note}\n`);
      }
      if (!values.json && rows.some((r) => r.action === 'installed')) stdout.write('a host reads a new skill when its next conversation starts\n');
      return rows.some((r) => r.action === 'skipped' && r.before === 'foreign') ? 1 : 0;
    }

    const rows = entries.map((e) => uninstallEntry(e, { base, libDir }));
    print(rows, (r) => `${r.id.padEnd(7)} ${r.action.padEnd(9)} ${r.path}${r.reason ? `  (${r.reason})` : ''}\n`);
    return 0;
  },
);
