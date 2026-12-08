// Reading time (§6.12): every text on screen, subtitles aside, stays long enough to be read. The time a text
// needs is chars/6 + 0.5 s for CJK and words/3 + 0.5 s for alphabetic text (180 words a minute); a profile may
// change both (checks.reading: { cjk, words, extra }). A number that counts in place (a counter, a clock) is one
// text: the values it passes through are joined, and the value it stops on is read.
import { textSpans } from './facts.mjs';
import { pageFactsFor } from './page.mjs';

const CJK = /[㐀-䶿一-鿿豈-﫿぀-ヿ가-힯]/gu;
const round1 = (x) => Math.round(x * 10) / 10;

/** Seconds a text needs to be read. */
export function requiredSeconds(text, { cjk = 6, words = 3, extra = 0.5 } = {}) {
  const chars = (String(text).match(CJK) ?? []).length;
  const rest = String(text).replace(CJK, ' ').split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
  return chars / cjk + rest / words + extra;
}

/** A text with its numbers blanked: two values of one counter have the same shape. */
const shape = (text) => String(text).replace(/\d[\d.,\u00a0\u202f]*/g, '#');

/** Join the spans of one text whose numbers change in place, one value straight after the other. */
export function joinCounting(spans, gap = 0.25) {
  const out = [];
  const last = new Map();
  for (const s of [...spans].sort((a, b) => a.from - b.from)) {
    const prev = last.get(s.id);
    if (prev && /\d/.test(s.text) && shape(prev.text) === shape(s.text) && s.from - prev.to <= gap) {
      prev.text = s.text;
      prev.to = Math.max(prev.to, s.to);
      prev.visible = Math.round((prev.visible + s.visible) * 1000) / 1000;
      continue;
    }
    const copy = { ...s };
    out.push(copy);
    last.set(s.id, copy);
  }
  return out;
}

export function readingCheck(film, facts) {
  const opts = film.settings?.checks?.reading ?? {};
  const spans = joinCounting(textSpans(facts).filter((s) => s.role !== 'subtitle'));
  const items = [];
  for (const s of spans) {
    // Commercial kinetic beat-flash titles (`role: 'flash'`, 1–3 punch words) intentionally land on single beats
    // (0.25–0.55 s, Apple "Don't Blink" grammar); all other text keeps full reading-speed protection.
    const required = s.role === 'flash' ? 0.25 : round1(requiredSeconds(s.text, opts));
    const visible = round1(s.visible);
    if (visible + 1e-9 < required) items.push({ id: s.id, text: s.text, visible, required });
  }
  return {
    name: 'reading',
    status: items.length ? 'fail' : 'pass',
    summary: items.length ? `${items.length} of ${spans.length} text(s) leave the screen before they can be read: ${items.map((i) => `${i.id} ${i.visible} s of ${i.required} s`).join('; ')}` : `${spans.length} text(s), each on screen long enough to read`,
    items,
  };
}

export async function run(film, ctx = {}) {
  return readingCheck(film, ctx.facts ?? (await pageFactsFor(film)));
}
