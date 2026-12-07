// The subtitles check (§6.11): the cues a film shows and ships. No overlaps, no empty cues, no line over the
// format's limit, and, when the subtitles are burned in, the text on screen is the cue at each cue's middle.
import { buildCues, maxCharsFor, maxLinesFor } from '../engine/subtitles/cues.mjs';
import { presets } from '../engine/render/page-settings.mjs';
import { textsAt, withFilmPage } from '../engine/render/open.mjs';

/** The film's cues, as the page and the SRT file both have them. */
export function filmCues(film) {
  if (!film.timeline) return [];
  return buildCues(film.timeline, {
    lang: film.json.language,
    preset: film.json.preset,
    fps: film.json.fps,
    overrides: film.settings.subtitles ?? {},
    presets: presets(),
  });
}

const flat = (text) => String(text).replace(/\s+/g, ' ').trim();

/**
 * What is wrong with a list of cues.
 * @returns {object[]} one item per problem
 */
export function cueProblems(cues, { lang, preset, overrides = {}, presetTable = presets() }) {
  const maxChars = maxCharsFor(lang, preset, { overrides, presets: presetTable });
  const maxLines = maxLinesFor(lang, presetTable);
  const items = [];
  cues.forEach((cue, i) => {
    if (!(cue.t1 > cue.t0)) items.push({ problem: 'empty', cue: i + 1, t0: cue.t0, t1: cue.t1, text: cue.text });
    const prev = cues[i - 1];
    if (prev && cue.t0 < prev.t1) items.push({ problem: 'overlap', cue: i + 1, t0: cue.t0, previousEnds: prev.t1, text: cue.text });
    const lines = cue.text.split('\n');
    if (lines.length > maxLines) items.push({ problem: 'too many lines', cue: i + 1, lines: lines.length, max: maxLines, text: cue.text });
    for (const line of lines) {
      if ([...line].length > maxChars) items.push({ problem: 'line too long', cue: i + 1, chars: [...line].length, max: maxChars, text: line });
    }
  });
  return items;
}

/**
 * @param {object} film from loadFilm()
 * @param {{ page?: import('playwright-core').Page }} [options] an open, ready page, for the burned-in comparison;
 *   when it is left out and the subtitles are burned in, the film's page is opened here
 * @returns {Promise<import('../lib/checks.mjs').CheckResult>}
 */
export async function subtitlesCheck(film, { page } = {}) {
  if (!film.timeline) return { name: 'subtitles', status: 'info', summary: 'no timeline yet', items: [] };
  const cues = filmCues(film);
  const items = cueProblems(cues, { lang: film.json.language, preset: film.json.preset, overrides: film.settings.subtitles ?? {} });
  const burnIn = Boolean(film.settings.subtitles?.burnIn);
  if (burnIn) {
    const compare = async (p) => {
      for (const [i, cue] of cues.entries()) {
        const mid = (cue.t0 + cue.t1) / 2;
        const shown = (await textsAt(p, mid)).filter((t) => t.role === 'subtitle').map((t) => t.text).join('\n');
        if (flat(shown) !== flat(cue.text)) items.push({ problem: 'on screen differs', cue: i + 1, at: Math.round(mid * 1000) / 1000, expected: cue.text, shown });
      }
    };
    if (page) await compare(page);
    else await withFilmPage(film.dir, compare);
  }
  const counts = items.reduce((m, it) => m.set(it.problem, (m.get(it.problem) ?? 0) + 1), new Map());
  const summary = items.length === 0
    ? `${cues.length} cues; no overlaps, none empty, every line within the limit${burnIn ? ', and the burned-in text matches' : ''}`
    : `${cues.length} cues; ${[...counts].map(([k, n]) => `${n} ${k}`).join(', ')}`;
  return { name: 'subtitles', status: items.length === 0 ? 'pass' : 'fail', summary, items };
}

export async function run(film) {
  return subtitlesCheck(film);
}
