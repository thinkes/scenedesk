// Gate records: where what a person decided at a gate is written down.
//
// review/gates.json is a list. A decision is added at its end and an earlier entry is never changed, so the
// delivery carries the whole history of the review, including every round that asked for changes.
import { existsSync } from 'node:fs';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { redact } from './home.mjs';

/** What a person can decide at a gate. */
/** What a person can decide at a gate. */
export const GATE_STATUSES = ['approved', 'changes'];
/** What one-sentence (express) mode records for a gate no one held: never a person's decision. */
export const SKIPPED = 'skipped';
/** The four gates every film has (§6.1); a profile may add its own after them. */
export const STANDARD_GATES = ['script', 'art', 'animatic', 'final'];

/**
 * What a gate may be called. The film's own gates are `script`, `art`, `animatic` and `final`; a profile can
 * name more (§6.1), so any name of this kind is accepted.
 */
export const GATE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

/**
 * Record a decision at a gate: one `{ gate, status, at, note }` added to the end of `review/gates.json`.
 * Whoever calls this is writing down what a person said; nothing here knows whether anyone looked.
 * @param {string} dir the film folder
 * @param {string} name the gate: `script`, `art`, `animatic`, `final`, or one a profile names
 * @param {'approved' | 'changes'} status
 * @param {string} [note] what was said, in the person's words; secrets are redacted
 * @returns {Promise<{ gate: string, status: string, at: string, note: string }>} the record that was added
 */
export async function gate(dir, name, status, note = '', { express = false } = {}) {
  if (typeof name !== 'string' || !GATE_NAME.test(name)) {
    throw new TypeError(`invalid gate name '${name}'; use letters, digits, dots and hyphens`);
  }
  if (status === SKIPPED ? !express : !GATE_STATUSES.includes(status)) {
    throw new TypeError(status === SKIPPED ? "'skipped' is recorded by one-sentence mode only; a person's decision is approved or changes" : `invalid gate status '${status}'; use ${GATE_STATUSES.join(' or ')}`);
  }
  if (typeof note !== 'string') throw new TypeError('the note must be a string');
  const root = resolve(dir);
  if (!existsSync(join(root, 'film.json'))) throw new Error(`${root} is not a film folder: it has no film.json`);

  return inOrder(async () => {
    const file = join(root, 'review', 'gates.json');
    const record = { gate: name, status, at: new Date().toISOString(), note: redact(note) };
    const list = await readList(file);
    await mkdir(join(root, 'review'), { recursive: true });
    await writeAtomic(file, `${JSON.stringify([...list, record], null, 2)}\n`);
    return record;
  });
}

// A missing file is an empty record. A damaged one is an error and is left exactly as it is.
async function readList(file) {
  let text;
  try {
    text = await readFile(file, 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    throw err;
  }
  let list;
  try {
    list = JSON.parse(text);
  } catch {
    throw new Error(`${file} is not valid JSON; fix or remove it before recording a gate`);
  }
  if (!Array.isArray(list)) throw new Error(`${file} must hold a list of gate records`);
  return list;
}

// Write beside the target, then rename, so an interrupted write never leaves half of the record.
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

// Adding a gate reads the list and writes it back, so two at the same moment would lose one. They take turns,
// in the order they were asked for. Gates are decided by people, so one line for all films costs nothing.
let queue = Promise.resolve();
function inOrder(task) {
  const run = queue.then(task);
  queue = run.catch(() => {});
  return run;
}
