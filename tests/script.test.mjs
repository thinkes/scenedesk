// Task 11: the script format, the tokenizer, token alignment.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { alignTokens, assignTimes } from '../lib/align.mjs';
import { checkScript, scriptMarkdown } from '../lib/script.mjs';
import { tokenize } from '../lib/text.mjs';

const words = (...texts) => texts.map((text, i) => ({ text, start: i * 0.2, end: i * 0.2 + 0.18 }));
const isMonotonic = (t) => t.every((x, i) => i === 0 || x.start >= t[i - 1].start);
const script = (lines, chapters = [{ id: 'c1', title: 'One' }]) => ({ title: 't', language: 'zh', chapters, lines });

test('mixed-script tokens: CJK split into characters, numbers whole', () => {
  assert.deepEqual(tokenize('AI 时代，1,000 人', 'zh').filter((t) => t.kind !== 'punct').map((t) => t.text), ['AI', '时', '代', '1,000', '人']);
  const t = tokenize('时代', 'zh');
  assert.equal(t[0].word, t[1].word);
  assert.deepEqual(tokenize('Nine in ten, 3.5%.', 'en').filter((x) => x.kind !== 'punct').map((x) => [x.text, x.kind]), [['Nine', 'word'], ['in', 'word'], ['ten', 'word'], ['3.5%', 'num']]);
});

test('Volcano-normalised words still time every script token', () => {
  const t = assignTimes(tokenize('2019年，他来了', 'zh'), words('二', '零', '一', '九', '年', '他', '来', '了'), { lang: 'zh' });
  assert.equal(t.length, 5);
  assert.ok(t.every((x) => x.start != null && x.end >= x.start) && isMonotonic(t));
  assert.deepEqual([t[0].start, t[0].end], [0, 0.78]); // "2019" spans 二零一九
});

test('unmatched tokens are placed between their neighbours by length', () => {
  const t = assignTimes(tokenize('the quick brown fox', 'en'), [{ text: 'the', start: 0, end: 0.2 }, { text: 'fox', start: 1.0, end: 1.3 }]);
  assert.deepEqual(t.map((x) => x.matched), [true, false, false, true]);
  assert.ok(t[1].start >= 0.2 && t[2].end <= 1.0 && isMonotonic(t));
});

test('alignTokens pairs tokens and leaves the unheard as null', () => {
  assert.deepEqual(alignTokens([{ text: 'a' }, { text: 'horse' }, { text: 'zzz' }], [{ text: 'a' }, { text: 'horse' }]), [[0, 0], [1, 1], [2, null]]);
});

test('a line of only "……" has no tokens and the script loads', () => {
  assert.equal(tokenize('……', 'zh').filter((t) => t.kind !== 'punct').length, 0);
  assert.doesNotThrow(() => checkScript(script([{ id: 'l01', chapter: 'c1', text: '……' }])));
});

test('the script is checked: one hook, phrases in their lines, known chapters, ids', () => {
  const hook = (id) => ({ id, chapter: 'c1', text: 'a b', marks: [{ kind: 'hook', phrase: 'a' }] });
  assert.throws(() => checkScript(script([hook('l01'), hook('l02')])), /one hook/);
  assert.throws(() => checkScript(script([{ id: 'l01', chapter: 'c1', text: 'a', marks: [{ kind: 'key', phrase: 'x' }] }])), /l01.*not in its text/);
  assert.throws(() => checkScript(script([{ id: 'l01', chapter: 'c9', text: 'a' }])), /c9/);
  assert.throws(() => checkScript(script([{ id: 'L 1', chapter: 'c1', text: 'a' }])), /line id/);
  assert.throws(() => checkScript(script([{ id: 'l01', chapter: 'c1', text: 'a' }, { id: 'l01', chapter: 'c1', text: 'b' }])), /two lines/);
  assert.throws(() => checkScript(script([{ id: 'l01', chapter: 'c1', text: 'a', pauseAfter: -1 }])), /pauseAfter/);
});

test('the gate-1 copy shows marks', () => {
  const md = scriptMarkdown(script([{ id: 'l01', chapter: 'c1', text: '塞翁失马，焉知非福', marks: [{ kind: 'hook', phrase: '焉知非福' }], screen: ['塞翁失马'] }]));
  assert.match(md, /«hook: 焉知非福»/);
  assert.match(md, /on screen: 塞翁失马/);
});
