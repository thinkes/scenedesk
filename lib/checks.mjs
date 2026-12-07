// Check results. Each check leaves a JSON file in review/checks/ and one row in review/checks.md.
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { redact } from './home.mjs';

/** @typedef {{ name: string, status: 'pass' | 'warn' | 'fail' | 'info', summary: string, items: object[] }} CheckResult */

const STATUSES = ['pass', 'warn', 'fail', 'info'];
const NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*$/; // becomes a file name, so it cannot hold a separator
const HEADER = '| name | status | summary |\n|---|---|---|\n';
const ROW = /^\| ([A-Za-z0-9][A-Za-z0-9._-]*) \| (?:pass|warn|fail|info) \| .*\|$/;

/**
 * Record a check result for a film: `review/checks/<name>.json` holds the whole result, and `review/checks.md`
 * keeps one row per check. A re-run replaces its row where it stands. Secrets are redacted from both files.
 * @param {string} filmDir
 * @param {CheckResult} result
 * @returns {Promise<void>}
 */
export async function writeCheck(filmDir, result) {
  validate(result);
  const dir = resolve(filmDir);
  await serialised(dir, async () => {
    await mkdir(join(dir, 'review', 'checks'), { recursive: true });
    await writeAtomic(join(dir, 'review', 'checks', `${result.name}.json`), `${redact(JSON.stringify(result, null, 2))}\n`);

    const table = join(dir, 'review', 'checks.md');
    const rows = new Map(); // name → row, in the order the checks first appeared
    for (const line of (await readIfThere(table)).split('\n')) {
      const match = ROW.exec(line);
      if (match) rows.set(match[1], line);
    }
    rows.set(result.name, `| ${result.name} | ${result.status} | ${cell(result.summary)} |`);
    await writeAtomic(table, `${HEADER}${[...rows.values()].join('\n')}\n`);
  });
}

function validate(result) {
  if (result === null || typeof result !== 'object') throw new TypeError('writeCheck: the result must be an object');
  if (typeof result.name !== 'string' || !NAME.test(result.name)) {
    throw new TypeError(`writeCheck: invalid check name ${JSON.stringify(result.name)}`);
  }
  if (!STATUSES.includes(result.status)) throw new TypeError(`writeCheck: invalid status ${JSON.stringify(result.status)}`);
  if (typeof result.summary !== 'string') throw new TypeError('writeCheck: summary must be a string');
  if (!Array.isArray(result.items)) throw new TypeError('writeCheck: items must be an array');
}

// A summary sits in one table cell: no line breaks, and a pipe must not end the cell.
const cell = (summary) => redact(summary).replace(/\s*\r?\n\s*/g, ' ').replace(/\|/g, '\\|').trim();

async function readIfThere(file) {
  try {
    return await readFile(file, 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') return '';
    throw err;
  }
}

// Write beside the target, then rename, so an interrupted write never leaves half a file.
async function writeAtomic(file, text) {
  const temp = `${file}.${process.pid}.tmp`;
  try {
    await writeFile(temp, text);
    await rename(temp, file);
  } catch (err) {
    await rm(temp, { force: true });
    throw err;
  }
}

// Checks may report at the same time. Updating the table is read-modify-write, so one film's updates take turns.
const tails = new Map();
function serialised(key, task) {
  const run = (tails.get(key) ?? Promise.resolve()).then(task);
  const tail = run.catch(() => {});
  tails.set(key, tail);
  tail.then(() => {
    if (tails.get(key) === tail) tails.delete(key);
  });
  return run;
}
