// `scenedesk gate`: writes down what a person decided at a gate. This is only the command line; lib/gates.mjs
// does the work. It records what it is told. It does not know whether anyone looked or listened.
import { gate, GATE_STATUSES } from '../../lib/gates.mjs';
import { redact } from '../../lib/home.mjs';

const USAGE = `usage: scenedesk gate <dir> <name> <${GATE_STATUSES.join('|')}> ["<note>"]`;

class UsageError extends Error {}

/**
 * The command line as the arguments of gate(): the film folder, the gate, what was decided, and the note,
 * which is one argument, so it goes in quotes.
 * @param {string[]} args
 * @returns {{ dir: string, name: string, status: string, note: string }}
 */
export function parseArgs(args) {
  if (args.length < 3 || args.length > 4) {
    throw new UsageError(`expected a folder, a gate, a decision and at most one note, got ${args.length} arguments`);
  }
  const [dir, name, status, note = ''] = args;
  if (!GATE_STATUSES.includes(status)) {
    throw new UsageError(`the decision must be ${GATE_STATUSES.join(' or ')}, not '${status}'`);
  }
  return { dir, name, status, note };
}

export const summary = 'record what a person decided at a gate';
export const usage = USAGE;

/**
 * `scenedesk gate <dir> <name> <approved|changes> ["<note>"]`. Exit code 0 when the decision is recorded, 1 when it
 * cannot be, 2 for a command line that is wrong.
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
    stderr.write(`scenedesk gate: ${err.message}\n${USAGE}\n`);
    return 2;
  }
  try {
    const record = await gate(parsed.dir, parsed.name, parsed.status, parsed.note);
    stdout.write(`Recorded gate '${record.gate}' as ${record.status}.\n`);
    return 0;
  } catch (err) {
    stderr.write(`scenedesk gate: ${redact(err?.message ?? String(err))}\n`);
    return 1;
  }
}
