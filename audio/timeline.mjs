// The timeline (§6.7): every narration line placed in time from its measured voice, with per-token times,
// gaps, chapters, the marked phrases, and room for the profile's title and end cards.
//
//   { version: 1, duration, gaps, cards?: { title: [t0, t1], end: [t0, t1] },
//     lines: [{ id, chapter, text, start, end, audio, in, words: [{ text, start, end }] }],
//     chapters: [{ id, title, start, end }], marks: [{ line, kind, phrase, start, end }] }
//
// A line starts where the one before it ended plus a gap: its own pauseAfter, else the chapter gap when the
// next line opens a chapter, else the line gap. Word times come from the voice provider when it gives them,
// else from forced alignment (audio/py/align.py), and are mapped onto the script's own tokens.
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { assignTimes } from '../lib/align.mjs';
import { libRoot } from '../lib/home.mjs';
import { madeSources, recordMade } from '../lib/made.mjs';
import { runPython } from '../lib/py.mjs';
import { loadScript } from '../lib/script.mjs';
import { baseLanguage, spoken, tokenize } from '../lib/text.mjs';
import { readWav, writeWav } from '../lib/wav.mjs';
import { speechBounds } from './trim.mjs';

const round6 = (x) => Math.round(x * 1e6) / 1e6;

export const DEFAULT_GAPS = { lead: 0.5, line: 0.25, chapter: 0.8, tail: 1.0 };
export const CARD_SECONDS = { title: 3.2, end: 4.0 };
const PAUSE_LINE = 0.8; // a line with nothing to say ("……") holds this long
const ALIGN = join(import.meta.dirname, 'py', 'align.py');
const r3 = (x) => Math.round(x * 1000) / 1000;

/**
 * Place the lines.
 * @param {object} script
 * @param {Record<string, { duration: number, words?: { text: string, start: number, end: number }[], in?: number, audio?: string }>} voices
 *   per line: the speech's length (after trimming), its word times from the speech's start, and where the
 *   speech starts in its file
 * @param {object} [gaps]
 * @param {{ cards?: { title?: boolean, end?: boolean }, language?: string }} [options]
 */
export function buildTimeline(script, voices, gaps = DEFAULT_GAPS, { cards = {}, language = script.language ?? 'en' } = {}) {
  const g = { ...DEFAULT_GAPS, ...gaps };
  const titleCard = cards.title ? CARD_SECONDS.title : 0;
  let t = titleCard + g.lead;
  const lines = [];
  script.lines.forEach((line, i) => {
    const tokens = spoken(tokenize(line.text, language));
    const voice = voices[line.id];
    const duration = tokens.length === 0 ? line.pause ?? PAUSE_LINE : voice?.duration;
    if (typeof duration !== 'number') throw new Error(`line ${line.id} has no voice yet`);
    const start = t;
    const end = t + duration;
    let words = [];
    if (tokens.length > 0) {
      const heard = (voice.words ?? []).map((w) => ({ text: w.text, start: start + w.start, end: start + w.end }));
      words = heard.length > 0
        ? assignTimes(tokens, heard, { lang: language, start, end }).map(({ text, start: s, end: e }) => ({ text, start: r3(Math.min(Math.max(s, start), end)), end: r3(Math.min(Math.max(e, start), end)) }))
        : evenWords(tokens, start, end);
    }
    lines.push({ id: line.id, chapter: line.chapter ?? null, text: line.text, start: r3(start), end: r3(end), audio: voice?.audio ?? null, in: r3(voice?.in ?? 0), words });
    const next = script.lines[i + 1];
    const gap = line.pauseAfter ?? (next && next.chapter !== line.chapter ? g.chapter : g.line);
    t = end + (next ? gap : 0);
  });
  const last = lines.at(-1)?.end ?? titleCard + g.lead;
  let duration = last + g.tail;
  const timeline = { version: 1, duration: 0, gaps: g, lines, chapters: [], marks: [] };
  if (cards.title || cards.end) {
    timeline.cards = {};
    if (cards.title) timeline.cards.title = [0, titleCard];
    if (cards.end) {
      timeline.cards.end = [r3(duration), r3(duration + CARD_SECONDS.end)];
      duration += CARD_SECONDS.end;
    }
  }
  timeline.duration = r3(duration);

  const chapterTitles = new Map((script.chapters ?? []).map((c) => [c.id, c.title]));
  for (const line of lines) {
    const current = timeline.chapters.at(-1);
    if (!current || current.id !== line.chapter) timeline.chapters.push({ id: line.chapter, title: chapterTitles.get(line.chapter) ?? '', start: line.start, end: line.end });
    else current.end = line.end;
  }
  for (const line of script.lines) {
    for (const mark of line.marks ?? []) {
      const placed = lines.find((l) => l.id === line.id);
      const span = phraseSpan(line.text, mark.phrase, placed, language);
      timeline.marks.push({ line: line.id, kind: mark.kind, phrase: mark.phrase, ...span });
    }
  }
  return timeline;
}

// Tokens spread evenly over a span by length: for drafts, and for a line nobody could align.
function evenWords(tokens, start, end) {
  const weight = (t) => Math.max(1, [...t.text].length);
  const total = tokens.reduce((n, t) => n + weight(t), 0);
  let at = start;
  return tokens.map((t) => {
    const share = ((end - start) * weight(t)) / total;
    const w = { text: t.text, start: r3(at), end: r3(at + share) };
    at += share;
    return w;
  });
}

// When a marked phrase is spoken: from its first token's start to its last token's end.
function phraseSpan(text, phrase, placed, language) {
  const at = text.indexOf(phrase);
  const tokens = spoken(tokenize(text, language));
  const inside = tokens.map((t, i) => [t, i]).filter(([t]) => t.start >= at && t.end <= at + phrase.length).map(([, i]) => i);
  if (inside.length === 0 || !placed?.words?.length) return { start: placed?.start ?? 0, end: placed?.end ?? 0 };
  return { start: placed.words[inside[0]].start, end: placed.words[inside.at(-1)].end };
}

/**
 * Make the film's timeline.json (and the voice stem mix/voice.wav, so the preview can play it).
 * @param {object} film from loadFilm()
 * @param {{ estimate?: boolean, model?: 'small' | 'medium', onProgress?: (text: string) => void }} [options]
 *   estimate: a draft from reading speed, before any voice exists
 */
export async function makeTimeline(film, { estimate = false, model = 'small', onProgress } = {}) {
  const script = loadScript(join(film.dir, 'script.json'));
  const language = film.json.language;
  const lang = baseLanguage(language);
  const cards = { title: Boolean(film.settings.cards?.title && film.profile), end: Boolean(film.settings.cards?.end && film.profile) };
  const voices = {};
  const pcmByLine = {};

  if (estimate) {
    // reading speed: about 4.2 Chinese characters, or 2.5 English words, a second
    for (const line of script.lines) {
      const tokens = spoken(tokenize(line.text, language));
      if (tokens.length === 0) continue;
      const units = lang === 'zh' || lang === 'ja' ? tokens.reduce((n, t) => n + [...t.text].length, 0) / 4.2 : tokens.length / 2.5;
      voices[line.id] = { duration: Math.max(0.6, units + 0.2) };
    }
  } else {
    const indexFile = join(film.dir, 'voice', 'voice.json');
    const index = existsSync(indexFile) ? JSON.parse(readFileSync(indexFile, 'utf8')) : {};
    const toAlign = [];
    for (const line of script.lines) {
      if (spoken(tokenize(line.text, language)).length === 0) continue;
      const file = join(film.dir, 'voice', `${line.id}.wav`);
      if (!existsSync(file)) throw new Error(`line ${line.id} has no voice yet: run \`scenedesk voice plan\` and \`scenedesk voice synth\` (or \`scenedesk timeline --estimate\` for a draft)`);
      const pcm = readWav(file).channels[0];
      const bounds = speechBounds(pcm, 48000);
      pcmByLine[line.id] = { pcm, bounds };
      const entry = index[line.id] ?? {};
      // the provider's word times; else the times speech recognition found before for this very audio (kept in
      // voice.json, so a rebuild, on any machine, lays out the same timeline without recognising it again)
      const words = Array.isArray(entry.words) && entry.words.length > 0
        ? entry.words.map((w) => ({ text: w.text, start: w.start - bounds.start, end: w.end - bounds.start }))
        : entry.aligned && entry.aligned.in === round6(bounds.start) && entry.aligned.model === model ? entry.aligned.words : null;
      voices[line.id] = { duration: bounds.end - bounds.start, words, in: bounds.start, audio: `voice/${line.id}.wav` };
      if (!words) toAlign.push(line);
    }
    if (toAlign.length > 0) {
      onProgress?.(`aligning ${toAlign.length} line(s) with speech recognition (${model})`);
      const dir = join(film.dir, 'voice', '.align');
      await mkdir(dir, { recursive: true });
      const items = [];
      for (const line of toAlign) {
        const { pcm, bounds } = pcmByLine[line.id];
        const clip = join(dir, `${line.id}.wav`);
        writeWav(clip, [pcm.subarray(Math.round(bounds.start * 48000), Math.round(bounds.end * 48000))], 48000, { bits: 16 });
        items.push({ audio: clip, text: line.text });
      }
      const { results } = await runPython(ALIGN, { lib: libRoot(), language: lang, model, items });
      toAlign.forEach((line, i) => {
        voices[line.id].words = results[i].words;
        if (index[line.id]) index[line.id].aligned = { model, in: round6(pcmByLine[line.id].bounds.start), words: results[i].words };
      });
      await rm(dir, { recursive: true, force: true });
      await writeFile(indexFile, `${JSON.stringify(index, null, 2)}\n`);
    }
  }

  const timeline = buildTimeline(script, voices, film.settings.gaps, { cards, language });
  if (estimate) timeline.draft = 'estimated from reading speed; no voice yet';
  await writeFile(join(film.dir, 'timeline.json'), `${JSON.stringify(timeline, null, 2)}\n`);
  // a timeline drawn from the voice (not an estimate) is recorded as made from the script and the voice index
  if (!estimate) recordMade(film.dir, 'timeline.json', madeSources(film)['timeline.json']);
  if (!estimate) await writeVoiceStem(film, timeline, pcmByLine);
  return timeline;
}

/** mix/voice.wav: every line's speech at its place in the timeline. */
export async function writeVoiceStem(film, timeline, pcmByLine = {}) {
  const total = Math.ceil(timeline.duration * 48000);
  const out = new Float32Array(total);
  for (const line of timeline.lines) {
    if (!line.audio) continue;
    const source = pcmByLine[line.id]?.pcm ?? readWav(join(film.dir, line.audio)).channels[0];
    const from = Math.round(line.in * 48000);
    const length = Math.round((line.end - line.start) * 48000);
    const at = Math.round(line.start * 48000);
    for (let i = 0; i < length && at + i < total && from + i < source.length; i++) out[at + i] += source[from + i];
  }
  await mkdir(join(film.dir, 'mix'), { recursive: true });
  writeWav(join(film.dir, 'mix', 'voice.wav'), [out], 48000);
  return join(film.dir, 'mix', 'voice.wav');
}
