// The script (§6.1 stage 3): narration lines with ids, grouped in chapters, with the hook phrase and key
// phrases marked for the checks, and the on-screen text each line plans (labels add what the voice does not
// say).
//
//   { title, language, chapters: [{ id, title }],
//     lines: [{ id, chapter, text, marks?: [{ kind: 'hook' | 'key', phrase }], screen?: string[], pauseAfter? }] }
import { readFileSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const ID = /^[a-z0-9-]+$/;

/**
 * Check a script object; throws an Error that names the line.
 * @param {object} script
 * @param {string} [where] for messages
 * @param {{ voices?: Record<string, object> }} [options] when given, every line's `speaker` must exist in `voices`
 */
export function checkScript(script, where = 'script.json', { voices } = {}) {
  if (script === null || typeof script !== 'object') throw new Error(`${where} must hold an object`);
  const chapters = script.chapters ?? [];
  if (!Array.isArray(chapters)) throw new Error(`${where}: chapters must be a list`);
  const chapterIds = new Set();
  for (const c of chapters) {
    if (typeof c?.id !== 'string' || !ID.test(c.id)) throw new Error(`${where}: chapter id ${JSON.stringify(c?.id)} must be lower-case letters, digits and hyphens`);
    if (chapterIds.has(c.id)) throw new Error(`${where}: two chapters are called ${c.id}`);
    chapterIds.add(c.id);
  }
  if (!Array.isArray(script.lines)) throw new Error(`${where}: lines must be a list`);
  const ids = new Set();
  let hooks = 0;
  for (const line of script.lines) {
    const id = line?.id;
    if (typeof id !== 'string' || !ID.test(id)) throw new Error(`${where}: line id ${JSON.stringify(id)} must be lower-case letters, digits and hyphens`);
    if (ids.has(id)) throw new Error(`${where}: two lines are called ${id}`);
    ids.add(id);
    if (typeof line.text !== 'string') throw new Error(`${where}: line ${id} needs its text`);
    if (line.chapter !== undefined && !chapterIds.has(line.chapter)) throw new Error(`${where}: line ${id} is in chapter '${line.chapter}', which is not in chapters`);
    for (const mark of line.marks ?? []) {
      if (mark.kind !== 'hook' && mark.kind !== 'key') throw new Error(`${where}: line ${id} has a mark of kind '${mark.kind}'; use hook or key`);
      if (typeof mark.phrase !== 'string' || mark.phrase === '' || !line.text.includes(mark.phrase)) {
        throw new Error(`${where}: line ${id} marks the phrase ${JSON.stringify(mark.phrase)}, which is not in its text`);
      }
      if (mark.kind === 'hook') hooks++;
    }
    if (line.screen !== undefined && (!Array.isArray(line.screen) || !line.screen.every((s) => typeof s === 'string'))) {
      throw new Error(`${where}: line ${id}: screen must be a list of strings`);
    }
    if (line.pauseAfter !== undefined && !(typeof line.pauseAfter === 'number' && line.pauseAfter >= 0)) {
      throw new Error(`${where}: line ${id}: pauseAfter must be a number of seconds, 0 or more`);
    }
    if (line.delivery !== undefined && (typeof line.delivery !== 'string' || line.delivery.trim() === '')) {
      throw new Error(`${where}: line ${id}: delivery must be a non-empty string`);
    }
    if (line.speaker !== undefined) {
      if (typeof line.speaker !== 'string' || !ID.test(line.speaker)) {
        throw new Error(`${where}: line ${id}: speaker ${JSON.stringify(line.speaker)} must be lower-case letters, digits and hyphens`);
      }
      if (voices !== undefined && !Object.hasOwn(voices ?? {}, line.speaker)) {
        throw new Error(`${where}: line ${id} names speaker '${line.speaker}', which has no voice in film.json "voices"`);
      }
    }
  }
  if (hooks > 1) throw new Error(`${where}: a film has one hook; this script marks ${hooks}`);
  return script;
}

/** Read and check a script.json. */
export function loadScript(path, options) {
  let script;
  try {
    script = JSON.parse(readFileSync(path, 'utf8'));
  } catch (err) {
    throw new Error(`cannot read ${path}: ${err.message}`);
  }
  return checkScript(script, path, options);
}

/** The script as Markdown for a person to read at gate 1, with marks shown as «hook: …». */
export function scriptMarkdown(script) {
  const out = [`# ${script.title || 'Untitled'}`, ''];
  const chapters = new Map((script.chapters ?? []).map((c) => [c.id, c.title]));
  let chapter;
  let words = 0;
  for (const line of script.lines) {
    if (line.chapter !== chapter) {
      chapter = line.chapter;
      out.push(`## ${chapters.get(chapter) ?? chapter ?? ''}`, '');
    }
    let text = line.text;
    for (const mark of line.marks ?? []) text = text.replace(mark.phrase, `«${mark.kind}: ${mark.phrase}»`);
    const who = line.speaker ? ` [${line.speaker}]` : '';
    const how = line.delivery ? ` *(${line.delivery})*` : '';
    out.push(`**${line.id}**${who}${how} ${text}${line.pauseAfter ? ` *(pause ${line.pauseAfter} s)*` : ''}`);
    for (const s of line.screen ?? []) out.push(`  - on screen: ${s}`);
    out.push('');
    words += /[　-鿿]/.test(line.text) ? [...line.text.replace(/[\p{P}\s]/gu, '')].length : line.text.split(/\s+/).filter(Boolean).length;
  }
  const cjk = script.lines.some((l) => /[　-鿿]/.test(l.text));
  const minutes = words / (cjk ? 260 : 150);
  out.push('---', '', `${script.lines.length} lines, about ${words} ${cjk ? 'characters' : 'words'}: roughly ${minutes.toFixed(1)} minutes spoken.`, '');
  return out.join('\n');
}

/** Write review/script.md for gate 1. */
export async function printScript(filmDir, script) {
  await mkdir(join(filmDir, 'review'), { recursive: true });
  const file = join(filmDir, 'review', 'script.md');
  await writeFile(file, scriptMarkdown(script));
  return file;
}
