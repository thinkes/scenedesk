// What every command shares: parsing its arguments, answering --help, and turning its errors into exit codes and
// messages. A command file does `export const run = command('name', USAGE, options, async (opts, io) => { … })`,
// and `export const summary = '…'`, the line `scenedesk --help` shows for it.
import { parseArgs } from 'node:util';
import { redact } from '../lib/home.mjs';

export class UsageError extends Error {}

/**
 * Whether a command line asks for help: `--help` or `-h` anywhere before a `--` that ends the options.
 * @param {string[]} args
 */
export function wantsHelp(args) {
  const end = args.indexOf('--');
  return (end === -1 ? args : args.slice(0, end)).some((arg) => arg === '--help' || arg === '-h');
}

/**
 * @param {string} name the command's name, for messages
 * @param {string} usage the usage line
 * @param {{ options?: object, positionals?: [number, number] }} spec node:util parseArgs options, and how many
 *   positional arguments are allowed (min, max)
 * @param {(opts: { values: object, positionals: string[] }, io: { stdout, stderr, signal }) => Promise<number | void>} body
 */
export function command(name, usage, spec, body) {
  async function run(args = [], { stdout = process.stdout, stderr = process.stderr, signal } = {}) {
    if (wantsHelp(args)) {
      stdout.write(`${usage}\n`);
      return 0;
    }
    let parsed;
    try {
      try {
        parsed = parseArgs({ args, allowPositionals: true, strict: true, options: spec.options ?? {} });
      } catch (err) {
        if (typeof err?.code === 'string' && err.code.startsWith('ERR_PARSE_ARGS_')) throw new UsageError(err.message.split(/\.\s|\n/)[0]);
        throw err;
      }
      const [min, max] = spec.positionals ?? [0, Infinity];
      if (parsed.positionals.length < min) throw new UsageError('an argument is missing');
      if (parsed.positionals.length > max) throw new UsageError(`expected at most ${max} argument(s), got ${parsed.positionals.length}`);
    } catch (err) {
      if (!(err instanceof UsageError)) throw err;
      stderr.write(`scenedesk ${name}: ${err.message}\n${usage}\n`);
      return 2;
    }
    try {
      const code = await body(parsed, { stdout, stderr, signal });
      return typeof code === 'number' ? code : 0;
    } catch (err) {
      if (err instanceof UsageError) {
        stderr.write(`scenedesk ${name}: ${err.message}\n${usage}\n`);
        return 2;
      }
      const text = process.env.SCENEDESK_DEBUG ? err?.stack ?? String(err) : err?.message ?? String(err);
      stderr.write(`scenedesk ${name}: ${redact(text)}\n`);
      return err?.name === 'AbortError' ? 130 : 1;
    }
  }
  run.usage = usage;
  return run;
}

/** Run a function with an AbortSignal that SIGINT and SIGTERM abort, and stop listening afterwards. */
export async function withSignals(fn) {
  const controller = new AbortController();
  const stop = () => controller.abort();
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
  try {
    return await fn(controller.signal);
  } finally {
    process.off('SIGINT', stop);
    process.off('SIGTERM', stop);
  }
}
