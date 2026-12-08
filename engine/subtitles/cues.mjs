// Subtitle cues from the timeline (§6.11). Pure; runs in Node and in the page.
//
// Each narration line is split at clause punctuation first, then packed greedily into cues of whole words up
// to the format's line length and line count. A CJK word is never split, a number stays whole, and a cue line
// never starts with closing punctuation. In Chinese, a trailing ，。、；： is dropped and ？！ kept. Times come
// from the first and last spoken token of a cue; a cue shorter than the minimum is extended into the gap after
// it, never over the next cue.
import { hasCjk, tokenize } from '../runtime/tokens.js';

const CLOSING = new Set([...'，。！？、；：」』）》…,.!?;:)]】〕']);
const CLAUSE_END = /[，。！？；：,.!?;:…—]$/u;
const ZH_DROP = /[，。、；：,;:]+$/u;
const CJK_LANGS = new Set(['zh', 'ja', 'ko']);

const DEFAULT_PRESETS = {
  '16:9': { maxChars: { zh: 20, ja: 20, ko: 20, en: 42 } },
  '9:16': { maxChars: { zh: 14, ja: 14, ko: 14, en: 32 } },
  '1:1': { maxChars: { zh: 16, ja: 16, ko: 16, en: 36 } },
  subtitles: { maxLines: { zh: 1, ja: 1, ko: 1, en: 2 }, minCue: 1.0, minGapFrames: 2 },
};

const base = (lang) => String(lang ?? 'en').split('-')[0].toLowerCase();
const length = (text) => [...text.trim()].length;

/** The longest subtitle line for a language and format, with a profile's override. */
export function maxCharsFor(lang, preset, { overrides = {}, presets = DEFAULT_PRESETS } = {}) {
  const b = base(lang);
  const o = overrides.maxChars;
  if (typeof o === 'number') return o;
  if (o && typeof o === 'object') {
    if (typeof o[lang] === 'number') return o[lang];
    if (typeof o[b] === 'number') return o[b];
  }
  const table = presets[preset]?.maxChars ?? DEFAULT_PRESETS[preset]?.maxChars ?? {};
  return table[lang] ?? table[b] ?? (CJK_LANGS.has(b) ? 20 : 42);
}

/** How many lines a cue may have in a language. */
export function maxLinesFor(lang, presets = DEFAULT_PRESETS) {
  const b = base(lang);
  return presets.subtitles?.maxLines?.[b] ?? (CJK_LANGS.has(b) ? 1 : 2);
}

// Times for each token of a line: the timeline's word times when they line up with the spoken tokens, else
// interpolated across the line by character position.
function tokenTimes(tokens, line) {
  const spokenTokens = tokens.filter((t) => t.kind !== 'punct');
  const words = line.words ?? [];
  if (words.length === spokenTokens.length && words.length > 0) {
    spokenTokens.forEach((t, i) => {
      t.t0 = words[i].start;
      t.t1 = words[i].end;
    });
  } else {
    const total = Math.max(1, line.text.length);
    for (const t of spokenTokens) {
      t.t0 = line.start + ((line.end - line.start) * t.start) / total;
      t.t1 = line.start + ((line.end - line.start) * t.end) / total;
    }
  }
}

// Words as units: the tokens of one segmenter word together, with closing punctuation right after attached.
function unitsOf(tokens) {
  const units = [];
  for (const t of tokens) {
    const last = units.at(-1);
    if (t.kind === 'punct' && last && [...t.text].every((c) => CLOSING.has(c) || c === '—')) {
      last.tokens.push(t);
      continue;
    }
    if (last && t.kind !== 'punct' && last.word === t.word) {
      last.tokens.push(t);
      continue;
    }
    units.push({ word: t.word, tokens: [t] });
  }
  return units;
}

// Split a two-line Latin cue near its middle, at a space, keeping both lines within the limit.
function balance(text, maxChars) {
  if (length(text) <= maxChars) return text;
  const spaces = [...text.matchAll(/ /g)].map((m) => m.index);
  let best = -1;
  for (const i of spaces) {
    const a = text.slice(0, i);
    const b = text.slice(i + 1);
    if (length(a) <= maxChars && length(b) <= maxChars) {
      if (best < 0 || Math.abs(i - text.length / 2) < Math.abs(best - text.length / 2)) best = i;
    }
  }
  return best < 0 ? text : `${text.slice(0, best)}\n${text.slice(best + 1)}`;
}

/**
 * @param {{ lines: { id: string, text: string, start: number, end: number, words?: object[] }[] }} timeline
 * @param {{ lang?: string, preset?: string, fps?: number, overrides?: object, presets?: object }} [options]
 * @returns {{ t0: number, t1: number, text: string, line: string }[]}
 */
export function buildCues(timeline, { lang = 'en', preset = '16:9', fps = 24, overrides = {}, presets = DEFAULT_PRESETS } = {}) {
  const maxChars = maxCharsFor(lang, preset, { overrides, presets });
  const maxLines = maxLinesFor(lang, presets);
  const limit = maxChars * maxLines;
  const cjkLang = CJK_LANGS.has(base(lang));
  const minCue = presets.subtitles?.minCue ?? 1.0;
  const minGap = (presets.subtitles?.minGapFrames ?? 2) / fps;
  const cues = [];

  for (const line of timeline.lines ?? []) {
    const text = String(line.text ?? '');
    const tokens = tokenize(text, lang);
    if (tokens.every((t) => t.kind === 'punct')) continue;
    tokenTimes(tokens, line);
    const units = unitsOf(tokens);

    // clauses: runs of units ending at clause punctuation
    const clauses = [];
    let current = [];
    for (const unit of units) {
      current.push(unit);
      const lastText = unit.tokens.at(-1).text;
      if (unit.tokens.at(-1).kind === 'punct' && CLAUSE_END.test(lastText)) {
        clauses.push(current);
        current = [];
      }
    }
    if (current.length > 0) clauses.push(current);

    const span = (group) => text.slice(group[0].tokens[0].start, group.at(-1).tokens.at(-1).end);
    const cleanClause = (group) => {
      let s = span(group).trim();
      if (cjkLang || hasCjk(s)) s = s.replace(ZH_DROP, '');
      return s;
    };
    const emitText = (parts, tokensList) => {
      const spokenTokens = tokensList.filter((t) => t.kind !== 'punct');
      if (spokenTokens.length === 0) {
        if (cues.length > 0 && cues.at(-1).line === line.id) cues.at(-1).text += parts.join(' ').trim();
        return;
      }
      let cueText = parts.join(' ').trim();
      if (maxLines > 1) cueText = balance(cueText, maxChars);
      cues.push({ t0: spokenTokens[0].t0, t1: spokenTokens.at(-1).t1, text: cueText, line: line.id });
    };

    // Join short adjacent clauses within a line when they fit the cue limit (with a space between CJK clauses).
    let pendingParts = [];
    let pendingTokens = [];
    const flushPending = () => {
      if (pendingParts.length === 0) return;
      emitText(pendingParts, pendingTokens);
      pendingParts = [];
      pendingTokens = [];
    };

    for (const clause of clauses) {
      const clauseText = cleanClause(clause);
      const clauseTokens = clause.flatMap((u) => u.tokens);
      const clauseSpoken = clauseTokens.filter((t) => t.kind !== 'punct');
      if (clauseSpoken.length === 0) {
        if (pendingParts.length > 0) pendingParts[pendingParts.length - 1] += span(clause).trim();
        else if (cues.length > 0 && cues.at(-1).line === line.id) cues.at(-1).text += span(clause).trim();
        continue;
      }
      if (length(clauseText) <= limit) {
        const joined = pendingParts.length ? `${pendingParts.join(' ')} ${clauseText}` : clauseText;
        const fitsJoined = maxLines > 1
          ? length(joined) <= limit && balance(joined, maxChars).split('\n').every((l) => length(l) <= maxChars)
          : length(joined) <= limit;
        if (pendingParts.length > 0 && fitsJoined) {
          pendingParts.push(clauseText);
          pendingTokens.push(...clauseTokens);
        } else {
          flushPending();
          pendingParts = [clauseText];
          pendingTokens = [...clauseTokens];
        }
        continue;
      }
      flushPending();
      let group = [];
      for (const unit of clause) {
        const trial = [...group, unit];
        const fits = length(cleanClause(trial)) <= limit;
        if (group.length > 0 && !fits) {
          emitText([cleanClause(group)], group.flatMap((u) => u.tokens));
          group = [unit];
        } else group = trial;
      }
      if (group.length > 0) emitText([cleanClause(group)], group.flatMap((u) => u.tokens));
    }
    flushPending();
  }

  cues.sort((a, b) => a.t0 - b.t0);
  for (let i = 0; i < cues.length; i++) {
    const cue = cues[i];
    const next = cues[i + 1];
    const ceiling = next ? next.t0 - minGap : Infinity;
    if (cue.t1 - cue.t0 < minCue) cue.t1 = Math.min(cue.t0 + minCue, Math.max(cue.t1, ceiling));
    if (cue.t1 > ceiling) cue.t1 = Math.max(cue.t0 + 0.001, ceiling);
    cue.t0 = Math.round(cue.t0 * 1000) / 1000;
    cue.t1 = Math.round(cue.t1 * 1000) / 1000;
  }
  return cues;
}

/** The cue showing at time t, or null. */
export function cueAt(cues, t) {
  for (const cue of cues) if (t >= cue.t0 && t < cue.t1) return cue;
  return null;
}
