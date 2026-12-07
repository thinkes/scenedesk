// The storyboard: rows from a film's shots, keys, events and timeline; the Markdown a person reads.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mmss, storyboardMarkdown, storyboardRows } from '../lib/storyboard.mjs';

const timeline = {
  duration: 20,
  chapters: [{ id: 'c1', title: 'Lost', start: 0, end: 10 }, { id: 'c2', title: 'Found', start: 10, end: 20 }],
  lines: [
    { id: 'l01', chapter: 'c1', text: 'A horse ran away.', start: 0.5, end: 4 },
    { id: 'l02', chapter: 'c1', text: 'He said maybe | luck.', start: 4, end: 12 },
  ],
};
const script = { lines: [{ id: 'l01' }, { id: 'l02', screen: ['Good luck?'] }] };
const shots = [
  { id: 's01', start: 0, end: 8, scene: 'frontier', size: 'wide', angle: 'eye', transition: null },
  { id: 's02', start: 8, end: 14, scene: 'yard', size: 'close', angle: 'low', transition: { kind: 'ink-bloom', dur: 1.5, means: 'time', why: 'months pass' } },
  { id: 's03', start: 14, end: 20, size: 'wide', angle: 'eye', transition: null },
];
const keys = {
  s01: { camera: [{ t: 0, x: 0, push: 0, why: 'establish the place' }, { t: 8, x: -100, push: 0.06 }], light: [{ t: 0, why: 'dusk' }], time: [], atmosphere: [{ kind: 'mist', keys: [{ t: 0, why: 'the year ends' }] }] },
  s02: { camera: [{ t: 8, x: 0, push: 0 }, { t: 14, x: 40, push: 0 }], light: [], time: [{ t: 12, rate: 0, why: 'freeze on the fall' }] },
  s03: { camera: [], light: [], time: [] },
};
const events = [{ t: 1, type: 'brush', shot: 's01' }, { t: 2, type: 'brush', shot: 's01' }, { t: 8.1, type: 'transition:ink-bloom', shot: 's02' }];

test('mmss is minutes and seconds with a decimal', () => {
  assert.equal(mmss(0), '00:00.0');
  assert.equal(mmss(65.5), '01:05.5');
});

test('rows: narration, chapters, reasons, sound and the summary', () => {
  const { rows, summary } = storyboardRows({ shots, keys, events, timeline, script, music: [{ id: 'score', t0: 0, t1: 20 }] });
  assert.equal(rows.length, 3);
  assert.deepEqual(rows[0].narration.map((l) => l.id), ['l01', 'l02']);
  assert.equal(rows[0].narration[1].continues, false);
  assert.deepEqual(rows[1].narration.map((l) => [l.id, l.continues]), [['l02', true]]);
  assert.deepEqual(rows[0].screen, ['Good luck?']);
  assert.equal(rows[0].chapter.title, 'Lost');
  assert.equal(rows[1].chapter.title, 'Found');
  assert.equal(rows[0].camera.move, 'pans left 100 px, pushes in 6%');
  assert.deepEqual(rows[0].camera.why, [{ t: 0, why: 'establish the place' }]);
  assert.deepEqual(rows[0].sound, { brush: 2 });
  assert.deepEqual(rows[1].time.notes, ['freeze at 12 s']);
  assert.deepEqual(rows[0].weather, [{ kind: 'mist', why: 'the year ends' }]);
  assert.deepEqual(rows[2].music, ['score']);
  assert.equal(summary.shots, 3);
  assert.equal(summary.transitions, 1);
  assert.equal(summary.transitionsPerMinute, 3);
  assert.deepEqual(summary.unnarrated, ['s03']);
  assert.deepEqual(summary.unreasoned, ['s02']); // a move with no reason
  assert.deepEqual(summary.sizes, { wide: 2, close: 1 });
});

test('markdown: a summary table, a section per shot, pipes escaped, a still when there is one', () => {
  const board = storyboardRows({ shots, keys, events, timeline, script });
  const md = storyboardMarkdown({ title: 'Test' }, board, { stills: { s01: 'storyboard/s01.png' } });
  assert.match(md, /^# Storyboard: Test/);
  assert.match(md, /\| 2 \| s02 \| 00:08\.0 \| 6 \| close \/ low \|/);
  assert.match(md, /ink-bloom \(time\)/);
  assert.match(md, /### 1\. s01 · 00:00\.0–00:08\.0 \(8 s\) · wide, eye · frontier/);
  assert.match(md, /!\[s01\]\(storyboard\/s01\.png\)/);
  assert.match(md, /\*\*l02\*\* \(continues\) He said maybe \| luck\./);
  assert.match(md, /Shots with no narration under them: s03/);
  assert.match(md, /Camera moves with no reason given: s02/);
  assert.match(md, /- transition in: ink-bloom, 1\.5 s, means time: months pass/);
});

test('an empty film does not divide by zero', () => {
  const { rows, summary } = storyboardRows({ shots: [], keys: {}, timeline: { lines: [] } });
  assert.deepEqual(rows, []);
  assert.equal(summary.meanShot, 0);
  assert.equal(summary.transitionsPerMinute, 0);
});
