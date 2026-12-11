// The script (§6.1 stage 3): narration lines with ids, grouped in chapters, with the hook phrase and key
// phrases marked for the checks, and the on-screen text each line plans (labels add what the voice does not
// say).
//
//   { title, language, chapters: [{ id, title }],
//     lines: [{ id, chapter, text, marks?: [{ kind: 'hook' | 'key', phrase }], screen?: string[], pauseAfter? }] }
import { readFileSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { madeSources, recordMade } from './made.mjs';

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

const CJK = /[㐀-䶿一-鿿豈-﫿぀-ヿ가-힯]/gu;
/** A line's length in breaths' worth: words, with 1.5 CJK characters to a word (20 words ≈ 30 characters). */
const units = (text) => {
  const cjk = (String(text).match(CJK) ?? []).length;
  const words = String(text).replace(CJK, ' ').split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
  return { cjk, words, units: words + cjk / 1.5 };
};
const plain = (text) => String(text).toLowerCase().replace(/[\p{P}\p{S}]/gu, ' ').replace(/\s+/g, ' ').trim();
const GREETING = [/^(hi|hello|hey|welcome)\b/i, /^(today,? (we|i|let's)|in (this|today's) (video|episode)|this (video|episode))\b/i, /^(大家好|哈喽|嗨|欢迎|今天(我们|咱们|来|给大家)|本期|这期|在这(个|期)视频)/u];
const DESCRIBES = [/\b(here (we|you) (can )?see|as you can see|you can see (here|that|the)|we can see|look at (this|the) (picture|image|screen))\b/i, /(如图所示|我们可以看到|大家可以看到|你可以看到|画面(中|上|里)|图中可以)/u];
const SUMMARY = [/^(in (summary|conclusion|short|a nutshell)|to (sum (it )?up|summari[sz]e|conclude|recap)|so,? (to sum up|in short)|the (lesson|moral|takeaway) (here )?is)\b/i, /^(总之|总而言之|综上|总结(一下|来说)|总的来说|简单来说|一句话总结|最后总结)/u];
const AND_THEN = [/^(and then|and so|then)\b/i, /^(然后|接着|之后|再然后)/u];
const matches = (patterns, text) => patterns.some((p) => p.test(String(text).trim()));

/**
 * Notes on the craft of a script (docs/directing.md § The narration pre-check), for the writer to weigh: none of them
 * is an error, and none stops a film. Each is { line (an id, or null for the film), kind, message }.
 * @param {object} script a checked script
 * @param {{ genre?: string }} [options] a commercial puts its key words on screen too, so it is not told off for it
 */
export function scriptNotes(script, { genre } = {}) {
  const lines = script.lines ?? [];
  const notes = [];
  if (!lines.length) return notes;
  const note = (line, kind, message) => notes.push({ line, kind, message });
  const hook = lines.findIndex((l) => (l.marks ?? []).some((m) => m.kind === 'hook'));
  if (hook < 0) note(null, 'hook', 'no line marks the hook: mark the question or the turn the film opens on (marks: [{ kind: "hook", phrase }]), so its timing is checked');
  else if (hook > 1) note(lines[hook].id, 'hook', `the hook waits until line ${hook + 1}: open on the question or the turn, not on the background`);
  if (matches(GREETING, lines[0].text)) note(lines[0].id, 'greeting', 'opens with a greeting or "in this video": open on the question, the turn or one concrete image');
  if (matches(SUMMARY, lines.at(-1).text)) note(lines.at(-1).id, 'summary', 'the last line sums up: answer the hook, or leave an image the viewer keeps');
  let chain = 0;
  const echoes = [];
  for (const line of lines) {
    const { cjk, words, units: n } = units(line.text);
    if (n > 28) note(line.id, 'breath', `longer than one breath (${cjk >= words ? `${cjk} characters` : `${words} words`}): split it into two lines`);
    if (matches(DESCRIBES, line.text)) note(line.id, 'describes', 'tells what the picture shows: say what it means, costs or changes instead');
    if (/[()（）[\]【】]/u.test(line.text)) note(line.id, 'brackets', 'has brackets, which a voice reads badly: say it plainly or put it on screen');
    if ((line.text.match(/\d(?:[\d,.]*\d)?/g) ?? []).length >= 3) note(line.id, 'numbers', 'three or more numbers in one breath: say one, and show the others on screen');
    chain = matches(AND_THEN, line.text) ? chain + 1 : 0;
    if (chain === 2) note(line.id, 'and-then', 'beats joined by "and then": join them by "but" or "therefore", or cut one');
    const said = plain(line.text);
    if ((line.screen ?? []).some((s) => (units(s).words >= 4 || units(s).cjk >= 8) && said.includes(plain(s)))) echoes.push(line.id);
  }
  // One line written on screen as it is said (a proverb, a quotation, the last line) is a device; many are slides.
  if (genre !== 'commercial' && echoes.length >= 3) {
    note(null, 'echo', `${echoes.length} lines put their own words on screen (${echoes.join(', ')}): the screen should add what the voice does not say (a date, a name, a number)`);
  }
  return notes;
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

/** The script as Markdown for a person to read at gate 1, with marks shown as «hook: …», then the craft notes. */
export function scriptMarkdown(script, { genre } = {}) {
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
  const notes = scriptNotes(script, { genre });
  if (notes.length) {
    out.push('## Notes on the craft', '', 'From `scenedesk script <film> check`; each is for the writer to weigh, none is an error.', '');
    for (const n of notes) out.push(`- ${n.line ? `**${n.line}** ` : ''}(${n.kind}) ${n.message}`);
    out.push('');
  }
  return out.join('\n');
}

/** Write review/script.md for gate 1. */
export async function printScript(filmDir, script, { genre } = {}) {
  await mkdir(join(filmDir, 'review'), { recursive: true });
  const file = join(filmDir, 'review', 'script.md');
  await writeFile(file, scriptMarkdown(script, { genre }));
  recordMade(filmDir, 'review/script.md', madeSources({ dir: filmDir })['review/script.md']);
  return file;
}
