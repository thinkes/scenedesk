// Tokens: narration text split the way the timeline, subtitles and alignment need it. Pure; runs in Node and
// in the page.
//
// Words come from Intl.Segmenter. A CJK word is split into single-character tokens, each keeping the index of
// the word it came from, so timing works per character while line breaking keeps words whole. A number with
// separators ("1,000", "3.5%") is one token. Punctuation is a token of its own kind.

const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;
const NUMBER = /^\p{N}+(?:[.,:]\p{N}+)*%?$/u;

/** Whether a string holds CJK characters. */
export const hasCjk = (text) => CJK.test(text);

/**
 * @param {string} text
 * @param {string} [lang]
 * @returns {{ text: string, start: number, end: number, kind: 'word' | 'cjk' | 'num' | 'punct', word: number }[]}
 *   start and end are UTF-16 offsets into text
 */
export function tokenize(text, lang = 'en') {
  const segmenter = new Intl.Segmenter(lang, { granularity: 'word' });
  const out = [];
  let word = 0;
  for (const s of segmenter.segment(String(text))) {
    const piece = s.segment;
    if (/^\s+$/u.test(piece)) continue;
    if (!s.isWordLike) {
      const last = out.at(-1);
      // a percent sign right after a number is read with it: "3.5%" is one token
      if (/^[%％]$/.test(piece) && last?.kind === 'num' && last.end === s.index) {
        last.text += piece;
        last.end += piece.length;
        continue;
      }
      out.push({ text: piece, start: s.index, end: s.index + piece.length, kind: 'punct', word: word++ });
      continue;
    }
    if (NUMBER.test(piece)) {
      out.push({ text: piece, start: s.index, end: s.index + piece.length, kind: 'num', word: word++ });
      continue;
    }
    if (CJK.test(piece)) {
      let i = s.index;
      for (const ch of piece) {
        out.push({ text: ch, start: i, end: i + ch.length, kind: CJK.test(ch) ? 'cjk' : 'word', word });
        i += ch.length;
      }
      word++;
      continue;
    }
    out.push({ text: piece, start: s.index, end: s.index + piece.length, kind: 'word', word: word++ });
  }
  return out;
}

/** The tokens that are spoken: everything but punctuation. */
export const spoken = (tokens) => tokens.filter((t) => t.kind !== 'punct');
