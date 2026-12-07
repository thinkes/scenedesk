// Review notes (§6.9): a person watches in the preview, presses N, and writes what should change at that
// moment. Notes live in review/notes.json as a list; the agent reads them, does the work and resolves them. A
// note is never deleted: resolving it records how it was resolved.
import { existsSync } from 'node:fs';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { redact } from './home.mjs';

const MAX_TEXT = 2000;

class BadNote extends Error {
  constructor(message) {
    super(message);
    this.status = 400;
  }
}

async function readNotes(dir) {
  const file = join(dir, 'review', 'notes.json');
  if (!existsSync(file)) return [];
  const list = JSON.parse(await readFile(file, 'utf8'));
  if (!Array.isArray(list)) throw new Error(`${file} must hold a list of notes`);
  return list;
}

async function writeNotes(dir, list) {
  await mkdir(join(dir, 'review'), { recursive: true });
  const file = join(dir, 'review', 'notes.json');
  const temp = `${file}.${process.pid}.${Date.now()}.tmp`;
  try {
    await writeFile(temp, `${JSON.stringify(list, null, 2)}\n`);
    await rename(temp, file);
  } catch (err) {
    await rm(temp, { force: true });
    throw err;
  }
}

// One read-modify-write at a time per film, so parallel notes never lose each other or share an id.
const queues = new Map();
function inTurn(dir, task) {
  const run = (queues.get(dir) ?? Promise.resolve()).then(task);
  queues.set(dir, run.catch(() => {}));
  return run;
}

/**
 * Add a note taken at film time t.
 * @param {string} filmDir
 * @param {{ t: number, shot?: string, line?: string, text: string }} note
 * @param {{ duration: number, fps: number }} film
 */
export function addNote(filmDir, note, { duration, fps }) {
  const dir = resolve(filmDir);
  if (note === null || typeof note !== 'object') throw new BadNote('a note must be an object');
  const { t, shot = null, line = null, text } = note;
  if (typeof text !== 'string' || text.trim().length < 1 || text.length > MAX_TEXT) throw new BadNote(`a note's text must be 1 to ${MAX_TEXT} characters`);
  if (typeof t !== 'number' || !Number.isFinite(t) || t < 0 || t > duration) throw new BadNote(`t must be a time from 0 to ${duration} s`);
  for (const [name, value] of [['shot', shot], ['line', line]]) {
    if (value !== null && (typeof value !== 'string' || value.length > 64)) throw new BadNote(`${name} must be an id`);
  }
  return inTurn(dir, async () => {
    const list = await readNotes(dir);
    const next = list.reduce((n, x) => Math.max(n, Number(String(x.id).slice(1)) || 0), 0) + 1;
    const saved = {
      id: `n${String(next).padStart(3, '0')}`,
      t: Math.round(t * 1000) / 1000,
      frame: Math.round(t * fps),
      shot,
      line,
      text: redact(text.trim()),
      status: 'open',
      created: new Date().toISOString(),
    };
    await writeNotes(dir, [...list, saved]);
    return saved;
  });
}

/**
 * The film's notes: the open ones, or all with { all: true }.
 * @param {{ dir: string } | string} film
 */
export async function listNotes(film, { all = false } = {}) {
  const list = await readNotes(resolve(typeof film === 'string' ? film : film.dir));
  return all ? list : list.filter((n) => n.status !== 'resolved');
}

/**
 * Mark a note resolved, saying how. The note stays in the list.
 * @param {{ dir: string } | string} film
 * @param {string} id
 * @param {string} resolution
 */
export function resolveNote(film, id, resolution) {
  const dir = resolve(typeof film === 'string' ? film : film.dir);
  if (typeof resolution !== 'string' || resolution.trim() === '') throw new Error('say how the note was resolved');
  return inTurn(dir, async () => {
    const list = await readNotes(dir);
    const note = list.find((n) => n.id === id);
    if (!note) throw new Error(`there is no note ${id}`);
    Object.assign(note, { status: 'resolved', resolution: redact(resolution.trim()), resolved: new Date().toISOString() });
    await writeNotes(dir, list);
    return note;
  });
}
