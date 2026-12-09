// The craft checks: notes on a script's storytelling (lib/script.mjs scriptNotes and the story check), text cut by the
// frame or sitting on other text (layout), and a picture that stands still too long (stillness).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { freezeSpans, freezeVerdict } from '../checks/stillness.mjs';
import { guardsSafeArea, layoutCheck } from '../checks/layout.mjs';
import { storyCheck } from '../checks/story.mjs';
import { scriptMarkdown, scriptNotes } from '../lib/script.mjs';

const line = (id, text, extra = {}) => ({ id, text, ...extra });
const hooked = (id, text, extra = {}) => line(id, text, { marks: [{ kind: 'hook', phrase: text.split(/[,.，。]/)[0] }], ...extra });
const kinds = (notes) => notes.map((n) => `${n.line ?? 'film'}:${n.kind}`);

test('a script that opens on its question, breathes and ends on an image has no notes', () => {
  const script = { lines: [
    hooked('l01', 'Why does a forest share its sugar with a tree that is not its own?'),
    line('l02', 'Under the moss, fungi wrap every root and trade water for carbon.'),
    line('l03', 'Next time you step on soft moss, half the forest is under your boots.'),
  ] };
  assert.deepEqual(scriptNotes(script), []);
  assert.equal(storyCheck({ script, settings: {} }).status, 'pass');
});

test('the notes find a missing or late hook, a greeting, a summing-up ending and a line past a breath', () => {
  const late = { lines: [line('l01', 'Hello everyone, welcome back to the channel.'), line('l02', 'Some background first.'), hooked('l03', 'But why did the pump matter?'), line('l04', 'In summary, data saves lives.')] };
  assert.deepEqual(kinds(scriptNotes(late)), ['l03:hook', 'l01:greeting', 'l04:summary']);
  assert.deepEqual(kinds(scriptNotes({ lines: [line('l01', '大家好，今天我们来聊聊塞翁失马。')] })), ['film:hook', 'l01:greeting']);
  const long = `${'one two three four five six seven '.repeat(4)}eight`;
  assert.deepEqual(kinds(scriptNotes({ lines: [hooked('l01', `Why ${long}?`)] })), ['l01:breath']);
  const zh = '这一句话写得非常非常长，长到一口气根本读不完，中间没有任何停顿的地方，听众也会跟着喘不过气来，最后什么也没有记住。';
  assert.deepEqual(kinds(scriptNotes({ lines: [hooked('l01', zh)] })), ['l01:breath']);
});

test('the notes find narration of the picture, brackets, a run of numbers and "and then" chains', () => {
  const script = { lines: [
    hooked('l01', 'Why did the engine stop?'),
    line('l02', 'As you can see, the piston moves (very fast).'),
    line('l03', 'It turns 2 times, at 3,000 rpm, for 4 strokes.'),
    line('l04', 'Then the valve opens.'),
    line('l05', 'Then the spark fires.'),
    line('l06', '如图所示，气缸里有活塞。'),
  ] };
  assert.deepEqual(kinds(scriptNotes(script)), ['l02:describes', 'l02:brackets', 'l03:numbers', 'l05:and-then', 'l06:describes']);
});

test('one line written on screen as it is said is a device; three are slides, except in a commercial', () => {
  const said = (id, text) => line(id, text, { screen: [text] });
  const one = { lines: [hooked('l01', 'Why do we keep paying?'), said('l02', 'What you spent is gone for good.')] };
  assert.deepEqual(scriptNotes(one), []);
  const three = { lines: [hooked('l01', 'Why do we keep paying?'), said('l02', 'What you spent is gone for good.'), said('l03', 'What you do next is yours.'), said('l04', 'Every choice starts from today.')] };
  assert.deepEqual(kinds(scriptNotes(three)), ['film:echo']);
  assert.deepEqual(scriptNotes(three, { genre: 'commercial' }), []);
  assert.match(scriptMarkdown(three), /## Notes on the craft[\s\S]*\(echo\) 3 lines put their own words on screen/);
});

test('the story check warns with the notes, and leaves a voiceless film to its pictures', () => {
  const r = storyCheck({ script: { lines: [line('l01', 'Hello and welcome.')] }, settings: {} });
  assert.equal(r.status, 'warn');
  assert.match(r.summary, /film hook, l01 greeting/);
  assert.equal(storyCheck({ script: { lines: [] }, settings: {} }).status, 'info');
  assert.equal(storyCheck({ settings: {} }).status, 'info');
});

// Page facts at 10 Hz for texts held still at their boxes, over five seconds with no transition.
const SIZE = { w: 1920, h: 1080 };
const facts = (texts, { transition = () => null } = {}) => {
  const samples = [];
  for (let k = 0; k < 50; k++) {
    const t = k / 10;
    samples.push({ t, items: texts.filter((s) => t >= (s.from ?? 0) && t < (s.to ?? 5)).map((s) => ({ role: 'label', size: 40, progress: 1, alpha: 1, ...s })) });
  }
  const frames = Array.from({ length: 121 }, (_, k) => ({ t: k / 24, transition: transition(k / 24) }));
  return { textHz: 10, texts: samples, duration: 5, fps: 24, size: SIZE, shots: [], frames };
};
const film16 = { json: { preset: '16:9' }, settings: {} };
const film916 = { json: { preset: '9:16' }, settings: {} };

test('layout: a text the frame cuts fails; one in the margin of a 16:9 film is the style’s to place', () => {
  const ok = facts([{ id: 'title', text: 'Four strokes', box: { x: 700, y: 100, w: 520, h: 80 } }, { id: 'source', text: 'Source: archive', box: { x: 700, y: 1040, w: 300, h: 30 } }]);
  assert.equal(layoutCheck(film16, ok).status, 'pass');
  const cut = layoutCheck(film16, facts([{ id: 'callout', text: 'crank gear', box: { x: 1800, y: 500, w: 300, h: 40 } }]));
  assert.equal(cut.status, 'fail');
  assert.equal(cut.items[0].kind, 'cut');
  assert.match(cut.summary, /callout "crank gear" is cut by the frame's edge/);
});

test('layout: two texts on top of each other warn; one fading out, or passing under a transition, does not', () => {
  const on = layoutCheck(film16, facts([{ id: 'a', text: 'carbon down', box: { x: 600, y: 500, w: 400, h: 60 } }, { id: 'b', text: 'water up', box: { x: 650, y: 510, w: 300, h: 60 } }]));
  assert.equal(on.status, 'warn');
  assert.deepEqual(on.items.map((i) => [i.kind, i.id, i.with]), [['overlap', 'a', 'b']]);
  const faint = layoutCheck(film16, facts([{ id: 'a', text: 'carbon down', box: { x: 600, y: 500, w: 400, h: 60 } }, { id: 'b', text: 'water up', alpha: 0.1, box: { x: 650, y: 510, w: 300, h: 60 } }]));
  assert.equal(faint.status, 'pass');
  const passing = facts([{ id: 'a', text: 'old', to: 1, box: { x: 600, y: 500, w: 400, h: 60 } }, { id: 'b', text: 'new', from: 0.5, box: { x: 650, y: 510, w: 300, h: 60 } }], { transition: (t) => (t >= 0.4 && t < 1.1 ? { kind: 'cross', p: 0.5 } : null) });
  assert.equal(layoutCheck(film16, passing).status, 'pass');
});

test('layout: in a 9:16 film a caption under the phone’s buttons warns; a counter is read at its last value', () => {
  assert.equal(guardsSafeArea(film16), false);
  assert.equal(guardsSafeArea(film916), true);
  assert.equal(guardsSafeArea({ json: { preset: '16:9' }, settings: { safeAreas: { '16:9': { bottom: 0.1 } } } }), true);
  const tall = { ...facts([]), size: { w: 1080, h: 1920 } };
  tall.texts = facts([{ id: 'cta', text: 'Order today', box: { x: 300, y: 1700, w: 480, h: 90 } }]).texts;
  const r = layoutCheck(film916, tall);
  assert.equal(r.status, 'warn');
  assert.equal(r.items[0].kind, 'unsafe');
  // a counter sliding in from the right edge while it counts, read once it stops inside the frame
  const counter = [1, 2, 3].map((n, i) => ({ id: 'count', text: `${n} STYLES`, from: i * 0.3, to: i * 0.3 + 0.3, box: { x: 1800 - i * 500, y: 500, w: 300, h: 80 } }));
  counter[2].to = 5;
  assert.equal(layoutCheck(film16, facts(counter)).status, 'pass');
  assert.equal(layoutCheck(film16, facts([{ ...counter[0], to: 5 }])).status, 'fail', 'a text that stops at the edge is cut');
});

test('stillness: spans are read from ffmpeg, the last image may hold, and a long stall under the voice warns', () => {
  const log = [
    '[freezedetect @ 0x1] lavfi.freezedetect.freeze_start: 34.4583',
    '[freezedetect @ 0x1] lavfi.freezedetect.freeze_duration: 9.58333',
    '[freezedetect @ 0x1] lavfi.freezedetect.freeze_end: 44.0417',
    '[freezedetect @ 0x1] lavfi.freezedetect.freeze_start: 74.5',
  ].join('\n');
  const spans = freezeSpans(log, 77.25);
  assert.deepEqual(spans.map((s) => [s.from, s.to, s.duration]), [[34.4583, 44.0417, 9.58], [74.5, 77.25, 2.75]]);
  const r = freezeVerdict(spans, { duration: 77.25, maxSeconds: 6 });
  assert.equal(r.status, 'warn');
  assert.equal(r.items.length, 1);
  assert.match(r.summary, /stands still from 34\.5 to 44\.0 s \(9\.6 s\)/);
  assert.equal(freezeVerdict([{ from: 60, to: 77.25, duration: 17.25 }], { duration: 77.25, maxSeconds: 6 }).status, 'pass', 'the held last image');
  assert.equal(freezeVerdict(spans, { duration: 77.25, maxSeconds: 10 }).status, 'pass');
});
