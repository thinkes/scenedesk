// Alignment: script tokens against what a voice provider or speech recognition heard, so every script token
// gets a time (§6.7). It works character by character over normal forms (lib/text.mjs), so a token can match
// several heard words ("2019" against 二 零 一 九) and a heard word can cover several tokens. Substitutions,
// insertions and deletions each cost 1.
import { normalChar } from './text.mjs';

// The normal characters of a list of items, each remembering which item it came from.
function charsOf(items, lang) {
  const out = [];
  items.forEach((item, i) => {
    for (const ch of [...String(item.text)]) {
      const n = normalChar(ch, lang);
      if (n !== '') for (const c of n) out.push({ c, i });
    }
  });
  return out;
}

// Minimum edit distance alignment of two character lists: the matched pairs [ia, ib] (equal characters only).
function alignChars(a, b) {
  const n = a.length;
  const m = b.length;
  const cost = new Uint32Array((n + 1) * (m + 1));
  const w = m + 1;
  for (let i = 0; i <= n; i++) cost[i * w] = i;
  for (let j = 0; j <= m; j++) cost[j] = j;
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const sub = cost[(i - 1) * w + (j - 1)] + (a[i - 1].c === b[j - 1].c ? 0 : 1);
      const del = cost[(i - 1) * w + j] + 1;
      const ins = cost[i * w + (j - 1)] + 1;
      cost[i * w + j] = Math.min(sub, del, ins);
    }
  }
  const pairs = [];
  let i = n;
  let j = m;
  while (i > 0 && j > 0) {
    const here = cost[i * w + j];
    const same = a[i - 1].c === b[j - 1].c;
    if (here === cost[(i - 1) * w + (j - 1)] + (same ? 0 : 1)) {
      if (same) pairs.push([i - 1, j - 1]);
      i--;
      j--;
    } else if (here === cost[(i - 1) * w + j] + 1) i--;
    else j--;
  }
  return pairs.reverse();
}

/**
 * Align two token lists: for each token of `a`, the first token of `b` it shares a character with, or null.
 * @param {{ text: string }[]} a
 * @param {{ text: string }[]} b
 * @param {string} [lang]
 * @returns {[number, number | null][]}
 */
export function alignTokens(a, b, lang = 'en') {
  const ca = charsOf(a, lang);
  const cb = charsOf(b, lang);
  const first = new Map();
  for (const [x, y] of alignChars(ca, cb)) if (!first.has(ca[x].i)) first.set(ca[x].i, cb[y].i);
  return a.map((_, i) => [i, first.has(i) ? first.get(i) : null]);
}

/**
 * Give every script token a start and an end. A token that shares characters with heard words takes their
 * times (from the first matched word's start to the last one's end); the rest are placed by character count
 * between their timed neighbours. Times never go backwards.
 * @param {{ text: string, kind?: string }[]} scriptTokens punctuation tokens are skipped
 * @param {{ text: string, start: number, end: number }[]} heard
 * @param {{ lang?: string, start?: number, end?: number }} [options] the line's bounds, for tokens before the
 *   first match or after the last
 * @returns {{ text: string, start: number, end: number, matched: boolean }[]}
 */
export function assignTimes(scriptTokens, heard, { lang = 'en', start, end } = {}) {
  const tokens = scriptTokens.filter((t) => t.kind !== 'punct');
  const ca = charsOf(tokens, lang);
  const cb = charsOf(heard, lang);
  const spans = tokens.map(() => null);
  for (const [x, y] of alignChars(ca, cb)) {
    const ti = ca[x].i;
    const word = heard[cb[y].i];
    spans[ti] = spans[ti] ? { start: Math.min(spans[ti].start, word.start), end: Math.max(spans[ti].end, word.end) } : { start: word.start, end: word.end };
  }
  const lo = start ?? heard[0]?.start ?? 0;
  const hi = end ?? heard.at(-1)?.end ?? lo;
  const weight = (t) => Math.max(1, [...t.text].length);
  const out = tokens.map((t, i) => ({ text: t.text, start: spans[i]?.start, end: spans[i]?.end, matched: spans[i] !== null }));

  // runs of unmatched tokens share the gap between their matched neighbours, by character count
  let i = 0;
  while (i < out.length) {
    if (out[i].matched) {
      i++;
      continue;
    }
    let j = i;
    while (j < out.length && !out[j].matched) j++;
    const from = i > 0 ? out[i - 1].end : lo;
    const to = j < out.length ? out[j].start : hi;
    const total = tokens.slice(i, j).reduce((n, t) => n + weight(t), 0);
    let at = from;
    for (let k = i; k < j; k++) {
      const share = ((Math.max(to, from) - from) * weight(tokens[k])) / total;
      out[k].start = at;
      out[k].end = at + share;
      at += share;
    }
    i = j;
  }
  // never backwards
  let floor = -Infinity;
  for (const t of out) {
    t.start = Math.max(t.start, floor);
    t.end = Math.max(t.end, t.start);
    floor = t.start;
  }
  return out.map((t) => ({ ...t, start: Math.round(t.start * 1000) / 1000, end: Math.round(t.end * 1000) / 1000 }));
}
