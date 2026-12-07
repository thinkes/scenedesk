// Reading time (§6.12): every text on screen, subtitles aside, stays long enough to be read. The time a text
// needs is chars/6 + 0.5 s for CJK and words/3 + 0.5 s for alphabetic text (180 words a minute); a profile may
// change both (checks.reading: { cjk, words, extra }).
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

export function readingCheck(film, facts) {
  const opts = film.settings?.checks?.reading ?? {};
  const spans = textSpans(facts).filter((s) => s.role !== 'subtitle');
  const items = [];
  for (const s of spans) {
    const required = round1(requiredSeconds(s.text, opts));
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
