// `scenedesk new`: makes a film folder. This is only the command line; lib/film.mjs does the work.
import { parseArgs as parseOptions } from 'node:util';
import { newFilm } from '../../lib/film.mjs';
import { redact } from '../../lib/home.mjs';
import { GENRES, PRESETS } from '../../lib/settings.mjs';

const USAGE =
  `usage: scenedesk new <dir> --style <slug> [--profile <name>] [--preset ${PRESETS.join('|')}] [--lang <code>] [--genre ${GENRES.join('|')}]`;

class UsageError extends Error {}

/**
 * The command line as the arguments of newFilm(), plus the folder: `<dir> --style <slug>` and, if wanted,
 * `--profile`, `--preset` and `--lang`.
 * @param {string[]} args
 * @returns {{ dir: string, style: string, profile?: string, preset?: string, lang?: string }}
 */
export function parseArgs(args) {
  let parsed;
  try {
    parsed = parseOptions({
      args,
      allowPositionals: true,
      strict: true,
      options: {
        style: { type: 'string' },
        profile: { type: 'string' },
        preset: { type: 'string' },
        lang: { type: 'string' },
        genre: { type: 'string' },
      },
    });
  } catch (err) {
    if (typeof err?.code !== 'string' || !err.code.startsWith('ERR_PARSE_ARGS_')) throw err;
    // Node's message goes on to explain the `--` convention; its first sentence says what is wrong
    throw new UsageError(err.message.split(/\.\s|\n/)[0]);
  }
  const { values, positionals } = parsed;
  if (positionals.length === 0) throw new UsageError('the folder to make is missing');
  if (positionals.length > 1) throw new UsageError(`expected one folder, got ${positionals.length}`);
  if (values.style === undefined) throw new UsageError('--style is required');
  return { dir: positionals[0], ...values };
}

export const summary = 'make a film folder in a style';
export const usage = USAGE;

/**
 * `scenedesk new <dir> --style <slug> [--profile <name>] [--preset <16:9|9:16|1:1>] [--lang <code>]`. Exit code 0
 * when the film is made, 1 when it cannot be, 2 for a command line that is wrong.
 * @param {string[]} [args]
 * @param {{ stdout?: { write(text: string): unknown }, stderr?: { write(text: string): unknown } }} [options] for tests
 * @returns {Promise<number>}
 */
export async function run(args = [], { stdout = process.stdout, stderr = process.stderr } = {}) {
  let parsed;
  try {
    parsed = parseArgs(args);
  } catch (err) {
    if (!(err instanceof UsageError)) throw err;
    stderr.write(`scenedesk new: ${err.message}\n${USAGE}\n`);
    return 2;
  }
  try {
    const { dir, ...options } = parsed;
    const film = await newFilm(dir, options);
    const { name, style, preset, language } = film.json;
    stdout.write(`Created the film '${name}' in ${film.dir}\n`);
    const profile = film.profile ? `profile ${film.profile.name}` : 'no profile';
    stdout.write(`  style ${style}, ${profile}, ${preset}, ${language}\n`);
    return 0;
  } catch (err) {
    stderr.write(`scenedesk new: ${redact(err?.message ?? String(err))}\n`);
    return 1;
  }
}
