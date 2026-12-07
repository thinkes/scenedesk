// Task 13: speech bounds, the timeline, the hook check.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildTimeline, DEFAULT_GAPS } from '../audio/timeline.mjs';
import { speechBounds } from '../audio/trim.mjs';
import { hookCheck } from '../checks/hook.mjs';

const near = (a, b, eps) => Math.abs(a - b) <= eps;

function toneWithSilence(before, tone, after, rate = 48000) {
  const pcm = new Float32Array(Math.round((before + tone + after) * rate));
  const a = Math.round(before * rate);
  for (let i = 0; i < Math.round(tone * rate); i++) pcm[a + i] = 0.3 * Math.sin((2 * Math.PI * 220 * i) / rate);
  return pcm;
}

const script3 = () => ({
  title: 't',
  language: 'en',
  chapters: [{ id: 'c1', title: 'One' }, { id: 'c2', title: 'Two' }],
  lines: [
    { id: 'l01', chapter: 'c1', text: 'The horse ran away.', marks: [{ kind: 'hook', phrase: 'ran away' }] },
    { id: 'l02', chapter: 'c1', text: 'Neighbours came.' },
    { id: 'l03', chapter: 'c2', text: 'Maybe, said the old man.', marks: [{ kind: 'key', phrase: 'Maybe' }] },
  ],
});
const voices = (...durations) => Object.fromEntries(durations.map((d, i) => [`l0${i + 1}`, { duration: d }]));

test('speech bounds of 0.4 s silence, 1 s tone, 0.3 s silence', () => {
  const b = speechBounds(toneWithSilence(0.4, 1, 0.3), 48000);
  assert.ok(near(b.start, 0.37, 0.015) && near(b.end, 1.43, 0.015), JSON.stringify(b));
  assert.deepEqual(speechBounds(new Float32Array(4800), 48000), { start: 0, end: 0.1 });
});

test('gaps: line, chapter, lead and tail', () => {
  const t = buildTimeline(script3(), voices(1.0, 2.0, 1.5), DEFAULT_GAPS);
  assert.deepEqual(t.lines.map((l) => l.start), [0.5, 1.75, 4.55]);
  assert.equal(t.duration, 7.05);
  assert.deepEqual(t.chapters.map((c) => [c.id, c.start, c.end]), [['c1', 0.5, 3.75], ['c2', 4.55, 6.05]]);
});

test('pauseAfter wins over the gaps; a "……" line holds; cards add their time', () => {
  const s = script3();
  s.lines[0].pauseAfter = 1.5;
  s.lines.splice(1, 0, { id: 'l1b', chapter: 'c1', text: '……' });
  const t = buildTimeline(s, voices(1.0, 2.0, 1.5), DEFAULT_GAPS, { cards: { title: true, end: true } });
  assert.deepEqual(t.lines.map((l) => [l.id, l.start]), [['l01', 3.7], ['l1b', 6.2], ['l02', 7.25], ['l03', 10.05]]);
  assert.deepEqual(t.cards, { title: [0, 3.2], end: [12.55, 16.55] });
  assert.equal(t.duration, 16.55);
  assert.deepEqual(t.lines[1].words, []);
});

test('words are spread over the line, and marks take their phrase\'s times', () => {
  const t = buildTimeline(script3(), voices(1.0, 2.0, 1.5), DEFAULT_GAPS);
  assert.deepEqual(t.lines[0].words.map((w) => w.text), ['The', 'horse', 'ran', 'away']);
  const hook = t.marks.find((m) => m.kind === 'hook');
  assert.ok(hook.start > 0.5 && hook.end === 1.5, JSON.stringify(hook));
});

test('provider word times are used, on the script\'s tokens', () => {
  const t = buildTimeline(script3(), { l01: { duration: 1, words: [{ text: 'the', start: 0, end: 0.1 }, { text: 'horse', start: 0.1, end: 0.4 }, { text: 'ran', start: 0.5, end: 0.7 }, { text: 'away', start: 0.7, end: 1 }] }, l02: { duration: 2 }, l03: { duration: 1.5 } }, DEFAULT_GAPS);
  assert.deepEqual(t.lines[0].words.map((w) => [w.text, w.start]), [['The', 0.5], ['horse', 0.6], ['ran', 1.0], ['away', 1.2]]);
});

test('the hook check reports, and fails only against a profile threshold', () => {
  const timeline = buildTimeline(script3(), voices(1.0, 2.0, 1.5), DEFAULT_GAPS);
  const film = (max) => ({ timeline, settings: { checks: max ? { hook: { maxSeconds: max } } : {} } });
  assert.equal(hookCheck(film()).status, 'info');
  assert.match(hookCheck(film()).summary, /hook ends at 1\.5 s/);
  assert.equal(hookCheck(film(1)).status, 'fail');
  assert.equal(hookCheck(film(3)).status, 'pass');
});
