// Text helpers for Node: the shared tokenizer (engine/runtime/tokens.js, which the page uses too) and the
// normal forms that alignment and the speech check compare.
export { tokenize, spoken, hasCjk } from '../engine/runtime/tokens.js';

const ZH_DIGITS = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
const PUNCT = /[\p{P}\p{S}\s]/u;

/** The base language of a code (zh-CN → zh). */
export const baseLanguage = (lang) => String(lang ?? 'en').split('-')[0].toLowerCase();

/**
 * One character in its normal form for comparison: NFKC, case-folded; punctuation and spaces give ''. In
 * Chinese, an Arabic digit becomes its Chinese numeral (2 → 二), the way a voice reads it.
 * @param {string} ch
 * @param {string} lang
 */
export function normalChar(ch, lang) {
  const n = ch.normalize('NFKC').toLowerCase();
  if (n === '' || PUNCT.test(n)) return '';
  if (baseLanguage(lang) === 'zh' && /^[0-9]$/.test(n)) return ZH_DIGITS[Number(n)];
  return n;
}

/** A string in its normal form, character by character. */
export const normalText = (text, lang) => [...String(text)].map((ch) => normalChar(ch, lang)).join('');
