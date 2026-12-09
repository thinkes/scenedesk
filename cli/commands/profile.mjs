// `scenedesk profile`: list, inspect, and initialize private channel profiles in <user data>/profiles/.
import { parseArgs } from 'node:util';
import { home, redact } from '../../lib/home.mjs';
import { initProfile, listProfiles, loadProfile } from '../../lib/profile.mjs';
import { GENRES, PRESETS } from '../../lib/settings.mjs';

const USAGE = [
  'usage: scenedesk profile list',
  '       scenedesk profile show <name>',
  `       scenedesk profile init <name> [--lang <code>] [--genre ${GENRES.join('|')}] [--presets ${PRESETS.join(',')}] [--mode express|gated] [--hook <sec>] [--burn-in] [--cards] [--force]`,
].join('\n');

export const summary = 'list, show and create private channel profiles';
export const usage = USAGE;

export async function run(args = [], { stdout = process.stdout, stderr = process.stderr } = {}) {
  const [sub, ...rest] = args;
  if (!sub || sub === '--help' || sub === '-h') {
    (sub ? stdout : stderr).write(`${USAGE}\n`);
    return sub ? 0 : 2;
  }
  try {
    if (sub === 'list') {
      const names = listProfiles();
      if (names.length === 0) stdout.write(`No profiles in ${home().profiles}\n`);
      else for (const name of names) stdout.write(`${name}\n`);
      return 0;
    }
    if (sub === 'show') {
      const name = rest[0];
      if (!name) {
        stderr.write(`scenedesk profile show: name is required\n${USAGE}\n`);
        return 2;
      }
      const p = loadProfile(name);
      stdout.write(`${p.dir}\n${JSON.stringify(p.json, null, 2)}\n`);
      return 0;
    }
    if (sub === 'init') {
      let parsed;
      try {
        parsed = parseArgs({
          args: rest,
          allowPositionals: true,
          strict: true,
          options: {
            lang: { type: 'string' },
            genre: { type: 'string' },
            presets: { type: 'string' },
            mode: { type: 'string' },
            hook: { type: 'string' },
            'burn-in': { type: 'boolean' },
            cards: { type: 'boolean' },
            force: { type: 'boolean' },
          },
        });
      } catch (err) {
        stderr.write(`scenedesk profile init: ${err.message}\n${USAGE}\n`);
        return 2;
      }
      const name = parsed.positionals[0];
      if (!name) {
        stderr.write(`scenedesk profile init: profile name is required\n${USAGE}\n`);
        return 2;
      }
      const { values } = parsed;
      const hookMaxSeconds = values.hook !== undefined ? Number(values.hook) : undefined;
      if (values.hook !== undefined && (!Number.isFinite(hookMaxSeconds) || hookMaxSeconds <= 0)) {
        stderr.write(`scenedesk profile init: --hook must be a positive number of seconds\n`);
        return 2;
      }
      const presets = values.presets ? values.presets.split(',').map((s) => s.trim()).filter(Boolean) : undefined;
      const profile = initProfile(name, {
        language: values.lang,
        genre: values.genre,
        presets,
        mode: values.mode,
        burnIn: values['burn-in'] ? true : undefined,
        hookMaxSeconds,
        cards: Boolean(values.cards),
        force: Boolean(values.force),
      });
      stdout.write(`Created profile '${profile.name}' in ${profile.dir}\n`);
      return 0;
    }
    stderr.write(`scenedesk profile: unknown subcommand '${redact(sub)}'\n${USAGE}\n`);
    return 2;
  } catch (err) {
    stderr.write(`scenedesk profile: ${redact(err?.message ?? String(err))}\n`);
    return 1;
  }
}
