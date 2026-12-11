// Task 26: the remaining checks and the check runner.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { FILM_CHECKS, repoCheck } from '../checks/index.mjs';
import { cameraCheck } from '../checks/camera.mjs';
import { contrastCheck, largeTextSize, readingMoment } from '../checks/contrast.mjs';
import { creditsCheck, deniedOnScreen } from '../checks/credits.mjs';
import { collectFacts, textSpans } from '../checks/facts.mjs';
import { flashFindings } from '../checks/flashes.mjs';
import { framingCheck } from '../checks/framing.mjs';
import { licenceCheck } from '../checks/licence.mjs';
import { privateCheck } from '../checks/private.mjs';
import { readingCheck, requiredSeconds } from '../checks/reading.mjs';
import { soundFindings, soundGestures } from '../checks/sound.mjs';
import { speechCheck } from '../checks/speech.mjs';
import { transitionsCheck } from '../checks/transitions.mjs';
import { bestVoice, synthesize } from '../audio/voice/system.mjs';
import { writeCredits } from '../lib/credits.mjs';
import { loadFilm, newFilm } from '../lib/film.mjs';
import { writeWav } from '../lib/wav.mjs';
import { tmpDir, tmpHome } from './helpers/index.mjs';
import { fixturePath, openFilm } from './helpers/page.mjs';

const SIZE = { w: 1920, h: 1080 };
const film = (extra = {}) => ({ settings: {}, timeline: { marks: [] }, ...extra });
const textFacts = (spans) => {
  const texts = [];
  for (let k = 0; k < 50; k++) {
    const t = k / 10;
    texts.push({ t, items: spans.filter((s) => t >= s.from - 1e-9 && t < s.to - 1e-9).map((s) => ({ id: s.id, text: s.text, role: s.role ?? 'label', box: { x: 0, y: 0, w: 10, h: 10 }, size: 20 })) });
  }
  return { textHz: 10, texts, duration: 5, fps: 24, size: SIZE, shots: [], frames: [] };
};

test('a label shown 0.6 s for 9 Chinese characters fails reading', () => {
  const r = readingCheck(film(), textFacts([{ id: 'label-1', text: '近塞之人死者十之九', from: 1, to: 1.6 }]));
  assert.equal(r.status, 'fail');
  assert.deepEqual(r.items[0], { id: 'label-1', text: '近塞之人死者十之九', visible: 0.6, required: 2.0 });
  assert.equal(readingCheck(film(), textFacts([{ id: 'label-1', text: '近塞之人死者十之九', from: 1, to: 3.2 }])).status, 'pass');
  assert.equal(requiredSeconds('The horse came back'), 4 / 3 + 0.5);
  assert.equal(readingCheck(film(), textFacts([{ id: 'sub', text: 'a very long subtitle that comes and goes', role: 'subtitle', from: 1, to: 1.2 }])).status, 'pass', 'subtitles are left out');
});

test('a number counting in place is read as one text, the value it stops on', () => {
  const counting = [0, 3, 7, 11, 15].map((n, i) => ({ id: 'num', text: String(n), from: 1 + i * 0.1, to: 1.1 + i * 0.1 }));
  const counter = [...counting.slice(0, -1), { id: 'num', text: '15', from: 1.4, to: 2.5 }];
  assert.equal(readingCheck(film(), textFacts(counter)).status, 'pass');
  // a price counting in its currency is still one text
  const price = [{ id: 'p', text: '$0.8M a year', from: 1, to: 1.1 }, { id: 'p', text: '$1.2M a year', from: 1.1, to: 3 }];
  assert.equal(readingCheck(film(), textFacts(price)).status, 'pass');
  // two different words in one place are two texts: the first must still be read
  const replaced = [{ id: 'cap', text: 'The horse ran away', from: 1, to: 1.4 }, { id: 'cap', text: 'The horse came back', from: 1.4, to: 4 }];
  assert.equal(readingCheck(film(), textFacts(replaced)).status, 'fail');
  // and a number that leaves and comes back much later is two texts
  const twice = [{ id: 'n', text: '4', from: 1, to: 1.2 }, { id: 'n', text: '5', from: 3, to: 4.5 }];
  assert.equal(readingCheck(film(), textFacts(twice)).status, 'fail');
});

test('a vendor name on screen fails credits; a word that only contains it does not', async () => {
  const spans = textSpans(textFacts([{ id: 'end', text: 'Made with Codex', from: 0, to: 2 }, { id: 'x', text: 'Lemons', from: 2, to: 3 }]));
  assert.deepEqual(deniedOnScreen(spans).map((d) => d.name), ['Codex']);
  tmpHome();
  const dir = join(tmpDir('credits'), 'film');
  await newFilm(dir, { style: 'ink-wash', lang: 'en' });
  const f = loadFilm(dir);
  assert.equal(creditsCheck(f, textFacts([])).status, 'fail', 'no CREDITS.md yet');
  await writeCredits(f);
  assert.equal(creditsCheck(f, textFacts([])).status, 'pass');
  assert.equal(creditsCheck(f, textFacts([{ id: 'end', text: 'Made with Codex', from: 0, to: 2 }])).status, 'fail');
  // a film about a tool may name it: film.json's checks.credits.allow
  assert.deepEqual(deniedOnScreen(spans, { allow: ['codex'] }), []);
  assert.equal(creditsCheck({ ...f, settings: { ...f.settings, checks: { credits: { allow: ['Codex'] } } } }, textFacts([{ id: 'end', text: 'Made with Codex', from: 0, to: 2 }])).status, 'pass');
});

test('private terms block the repo check', () => {
  tmpHome();
  const root = tmpDir('repo');
  mkdirSync(join(root, 'docs'));
  writeFileSync(join(root, 'docs', 'x.md'), 'Our channel is secret-channel.\n');
  writeFileSync(join(root, 'docs', 'y.md'), 'Nothing here.\n');
  execFileSync('git', ['init', '-q'], { cwd: root });
  execFileSync('git', ['add', '.'], { cwd: root });
  const terms = join(tmpDir('terms'), 'private-terms.txt');
  writeFileSync(terms, '# one a line\nsecret-channel\n');
  const r = privateCheck({ root, termsFile: terms });
  assert.equal(r.status, 'fail');
  assert.deepEqual(r.items.map((i) => i.file), ['docs/x.md']);
  assert.equal(privateCheck({ root, termsFile: join(tmpDir('none'), 'missing.txt') }).status, 'info');
});

const shots = (a, b, transition = null) => [{ id: 's07', start: 0, end: 2, scene: 'yard', size: a.size ?? 'medium', angle: 'eye', transition: null }, { id: 's08', start: 2, end: 4, scene: 'yard', size: b.size ?? 'medium', angle: 'eye', transition }];
const frames = (ha, hb) => [{ t: 1.9, shot: 's07', assets: [{ name: 'horse', h: ha }] }, { t: 2, shot: 's08', assets: [{ name: 'horse', h: hb }] }];

test('two same-size shots of one scene fail framing, naming both; a link or a real change passes', () => {
  const jump = framingCheck(film(), { shots: shots({}, {}), frames: frames(300, 320) });
  assert.equal(jump.status, 'fail');
  assert.match(jump.items[0].message, /s07.*s08/);
  assert.equal(framingCheck(film(), { shots: shots({}, {}), frames: frames(300, 450) }).status, 'pass');
  assert.equal(framingCheck(film(), { shots: shots({}, {}, { kind: 'match-cut', means: 'link' }), frames: frames(300, 320) }).status, 'pass');
  assert.equal(framingCheck(film(), { shots: shots({}, {}), frames: [{ t: 1.9, shot: 's07', assets: [] }, { t: 2, shot: 's08', assets: [] }] }).status, 'warn');
});

const panFrames = (pxPerSecond, follow = false) => Array.from({ length: 73 }, (_, k) => ({ t: k / 24, shot: 's1', camera: { x: (pxPerSecond * k) / 24, y: 0, push: 0, moving: k > 0, why: 'across the river', follow } }));

test('a pan of one frame width in 3 s fails camera; marked follow, it warns; a slow pan passes', () => {
  const facts = (f) => ({ fps: 24, size: SIZE, frames: f });
  assert.equal(cameraCheck(film(), facts(panFrames(1920 / 3))).status, 'fail');
  assert.equal(cameraCheck(film(), facts(panFrames(1920 / 3, true))).status, 'warn');
  const slow = cameraCheck(film(), facts(panFrames(200)));
  assert.equal(slow.status, 'pass');
  assert.equal(slow.items.find((i) => i.kind === 'move').why, 'across the river');
});

test('a transition over the hook fails transitions; too many fail; spaced ones pass', () => {
  const hook = { kind: 'hook', phrase: 'ran away', line: 'l01', start: 1, end: 2.5 };
  const tr = (id, start) => ({ id, start, transition: { kind: 'ink-bloom', dur: 1.2, means: 'time' } });
  assert.equal(transitionsCheck(film({ timeline: { marks: [hook] } }), { duration: 60, shots: [tr('s2', 2)] }).status, 'fail');
  assert.equal(transitionsCheck(film({ timeline: { marks: [hook] } }), { duration: 60, shots: [tr('s2', 10), tr('s3', 30)] }).status, 'pass');
  assert.equal(transitionsCheck(film({ timeline: { marks: [] } }), { duration: 60, shots: [tr('s2', 10), tr('s3', 20), tr('s4', 30)] }).status, 'fail');
});

// the foley stem with one click per placed sound, peaking where `peak` says
function stem(peaks, duration = 10) {
  const x = new Float32Array(duration * 48000);
  for (const p of peaks) for (let i = 0; i < 240; i++) x[Math.round(p * 48000) + i] += Math.exp(-i / 60);
  return x;
}

test('a foley peak two frames early fails sound; in sync passes', () => {
  const placed = [{ t: 2, type: 'brush', start: 1.9, layer: 'foley' }];
  assert.equal(soundFindings({ placed, foley: stem([2 + 1 / 24]), fps: 24, duration: 10 }).status, 'pass');
  assert.equal(soundFindings({ placed, foley: stem([2 - 2 / 24]), fps: 24, duration: 10 }).status, 'fail');
});

test('crowded is counted as an ear groups sounds: a steady count or beat is one event, layered hits are one', () => {
  const at = (t, type) => ({ t, type, start: t, layer: 'foley' });
  const measure = (p) => ({ peak: p.start, onset: p.start });
  const density = (placed) => soundFindings({ placed, measure, fps: 24, duration: 12 }).items.find((i) => i.kind === 'density');
  const labels = (placed) => soundGestures([...placed].sort((a, b) => a.start - b.start)).map((g) => `${g.label}×${g.size}`);
  // twelve taps on a 0.48 s beat, a brush and a transition layered on one of them: one event, not fourteen
  const beat = Array.from({ length: 12 }, (_, i) => at(i * 0.48, 'tap'));
  assert.equal(density([...beat, at(0.48, 'brush'), at(0.5, 'transition:wipe')]), undefined);
  assert.deepEqual(labels([...beat, at(0.48, 'brush'), at(0.5, 'transition:wipe')]), ['tap pulse×12']);
  // ten different strokes in ten seconds are ten events: crowded
  const strokes = ['brush', 'paper', 'tap', 'write', 'seal', 'brush', 'paper', 'tap', 'write', 'seal'].map((type, i) => at(0.2 + i * 0.97, type));
  const crowded = density(strokes);
  assert.equal(crowded.count, 10);
  assert.match(crowded.message, /^10 sound events in the 10 s from 0\.2 s \(2 brush, 2 paper, .*\): crowded$/);
  // a count that speeds up: its slow first taps are heard one by one, its quick tail (each within 0.3 s) as one flurry
  const accelerating = [0, 0.8, 1.35, 1.73, 1.99, 2.17, 2.29].map((t) => at(t, 'tap'));
  assert.deepEqual(labels(accelerating), ['tap×1', 'tap×1', 'tap×1', 'tap flurry×4']);
  // the ear follows the taps through a sound of another kind between them, and a sound on one of them joins it
  assert.deepEqual(labels([...[3, 3.25, 3.4, 3.5].map((t) => at(t, 'tap')), at(3.32, 'paper'), at(3.42, 'colour')]), ['tap flurry×4', 'paper×1']);
  // sounds placed for one moment are one hit, even with their attacks 70 ms apart; other moments stay apart
  assert.deepEqual(labels([{ ...at(1, 'write'), start: 0.95 }, { ...at(1, 'brush'), start: 1.02 }, at(2, 'brush')]), ['write×1', 'brush×1']);
  // slow taps at an uneven pace stay single events, and nine of them in ten seconds are crowded
  const uneven = [0, 1.3, 2.1, 3.6, 4.3, 5.9, 6.8, 8.1, 9.2].map((t) => at(t, 'tap'));
  assert.equal(density(uneven).count, 9);
});

test('a third sting, or any comic sound, in an ink-wash film fails sound; lightning with its thunder is one sting', () => {
  const stings = { perFilm: 2, comic: false };
  const sting = (t) => ({ t, type: 'lightning', start: t, layer: 'sting' });
  assert.equal(soundFindings({ placed: [sting(1), sting(4), sting(7)], foley: stem([1, 4, 7]), fps: 24, duration: 10, stings }).status, 'fail');
  assert.equal(soundFindings({ placed: [{ t: 3, type: 'bounce', start: 3, layer: 'comic', sound: 'pack:boing' }], foley: stem([3]), fps: 24, duration: 10, stings }).status, 'fail');
  const one = soundFindings({ placed: [sting(4)], foley: stem([4 + 1 / 24]), fps: 24, duration: 10, stings });
  assert.equal(one.items.find((i) => i.kind === 'stings').count, 1);
  assert.equal(one.status, 'pass');
  const onHook = soundFindings({ placed: [sting(1)], foley: stem([1 + 1 / 24]), fps: 24, duration: 10, stings, marks: [{ kind: 'hook', phrase: 'p', start: 0.5, end: 2 }] });
  assert.equal(onHook.status, 'fail');
});

test('a label in deep shadow (exposure −1.6) fails contrast; on bare paper it passes', async () => {
  for (const [light, want] of [[{ exposure: -1.6, relief: 0 }, 'fail'], [{ relief: 0 }, 'pass']]) {
    const f = await openFilm(fixturePath('inkwash'), { query: `?variant=label&light=${encodeURIComponent(JSON.stringify(light))}` });
    const facts = await collectFacts(f.page);
    const r = await contrastCheck(film(), f.page, facts);
    await f.close();
    assert.equal(r.status, want, JSON.stringify(r.items));
  }
});

test('large text, needing 3:1, is half as large again as the subtitles (WCAG 18 pt against a 12 pt body)', () => {
  assert.equal(largeTextSize({ w: 1920, h: 1080 }), 75); // subtitles 50 px
  assert.equal(largeTextSize({ w: 1080, h: 1920 }), 75); // the short side, in a vertical frame too
});

test('contrast is measured where a text is whole and no transition passes over it', () => {
  const frames = [];
  for (let k = 0; k <= 240; k++) frames.push({ t: k / 24, transition: k >= 144 && k < 192 ? { kind: 'ink-bloom', p: 0 } : null });
  assert.equal(readingMoment({ from: 2, to: 9, whole: { from: 3, to: 9 } }, frames).toFixed(2), '4.48', 'whole 3–9 s, a transition 6–8 s: the clear part 3–6 s');
  assert.equal(readingMoment({ from: 2, to: 9, whole: null }, frames).toFixed(2), '3.98', 'never whole: its time on screen, still clear of the transition');
  assert.equal(readingMoment({ from: 6.2, to: 7.5, whole: null }, frames).toFixed(2), '6.85', 'only under a transition: the middle of its time');
});

test('a text being written is measured for contrast once it is whole, not half written', async () => {
  const f = await openFilm(fixturePath('inkwash'), { query: `?variant=written&light=${encodeURIComponent(JSON.stringify({ relief: 0 }))}` });
  const facts = await collectFacts(f.page);
  const [span] = textSpans(facts);
  assert.ok(span.whole && span.whole.from >= 4.4 && span.whole.from <= 4.6, `whole from 4.5 s: ${JSON.stringify(span.whole)}`);
  const r = await contrastCheck(film(), f.page, facts);
  await f.close();
  assert.equal(r.status, 'pass', JSON.stringify(r.items));
  assert.ok(r.items[0].t >= 4.5, `measured where it is whole: ${r.items[0].t}`);
});

// frames at 64 × 36: a level of grey, with n flashes in a second from frame 24
function flashing(n, seconds = 3) {
  const frames = [];
  for (let k = 0; k < seconds * 24; k++) {
    const phase = k - 24;
    const bright = phase >= 0 && phase < n * 4 && phase % 4 < 2;
    frames.push(Buffer.alloc(64 * 36 * 3, bright ? 230 : 40));
  }
  return frames;
}

test('four flashes in one second fail flashes; one flash passes; a red flash counts', () => {
  assert.equal(flashFindings(flashing(4), 24).status, 'fail');
  assert.equal(flashFindings(flashing(1), 24).status, 'pass');
  const red = [];
  for (let k = 0; k < 72; k++) {
    const on = k >= 24 && k < 40 && k % 4 < 2;
    const b = Buffer.alloc(64 * 36 * 3);
    for (let i = 0; i < b.length; i += 3) [b[i], b[i + 1], b[i + 2]] = on ? [220, 10, 10] : [60, 60, 60];
    red.push(b);
  }
  assert.ok(flashFindings(red, 24).items.some((i) => i.kind === 'red'));
});

test('speech reports exactly the planted difference', async (t) => {
  if (!(await bestVoice('en'))) {
    t.skip('no system voice');
    return;
  }
  const { pcm } = await synthesize({ text: 'The old man lost his house at the frontier.', language: 'en' });
  const lead = new Float32Array(48000 * 0.5);
  const audio = join(tmpDir('speech'), 'master.wav');
  writeWav(audio, [Float32Array.from([...lead, ...pcm, ...lead])]);
  const end = 0.5 + pcm.length / 48000;
  const r = await speechCheck({ dir: tmpDir('f'), json: { language: 'en' }, timeline: { marks: [], lines: [{ id: 'l01', start: 0.5, end, audio: 'voice/l01.wav', text: 'The old man lost his horse at the frontier.' }] } }, { audio, models: ['small'] });
  assert.equal(r.status, 'warn');
  assert.deepEqual(r.items.map((i) => i.expected), ['horse']);
});

test('speech: a difference that sounds as written is listed, not warned about; the last pass weighs it', async () => {
  const audio = join(tmpDir('speech-alike'), 'master.wav');
  writeWav(audio, [new Float32Array(48000 * 4)]);
  const lines = [
    { id: 'l01', start: 0.2, end: 1.8, audio: 'voice/l01.wav', text: 'Look down at a tiny fir sapling.' },
    { id: 'l02', start: 2.0, end: 3.8, audio: 'voice/l02.wav', text: 'More than seventy men worked there.' },
  ];
  const film = { dir: tmpDir('f'), json: { language: 'en' }, timeline: { marks: [], lines } };
  const asked = [];
  const answers = {
    small: [{ differences: [{ expected: 'fir', heard: 'fur' }] }, { differences: [{ expected: '70', heard: '17' }] }],
    medium: [
      { differences: [{ expected: 'fir', heard: 'fur', gap: -1.25, soundAlike: true }] },
      { differences: [{ expected: '70', heard: '17', gap: -6.95, soundAlike: false }] },
    ],
  };
  const compare = async (req) => {
    asked.push({ model: req.model, score: req.score, n: req.items.length });
    return { results: answers[req.model].slice(0, req.items.length) };
  };
  const r = await speechCheck(film, { audio, models: ['small', 'medium'], compare });
  // small is not asked to weigh, medium (the last pass) is
  assert.deepEqual(asked, [{ model: 'small', score: false, n: 2 }, { model: 'medium', score: true, n: 2 }]);
  assert.equal(r.status, 'warn');
  assert.deepEqual(r.items.map((i) => [i.line, i.expected, i.medium]), [['l02', '70', '17']]);
  assert.deepEqual(r.soundAlike, [{ line: 'l01', expected: 'fir', heard: 'fur', gap: -1.25 }]);
  assert.match(r.summary, /sounding as written: l01 "fir" as "fur"/);
  // with small alone, small is the last pass and weighs
  asked.length = 0;
  answers.small = answers.medium;
  const alone = await speechCheck({ ...film, timeline: { marks: [], lines: [lines[0]] } }, { audio, models: ['small'], compare });
  assert.deepEqual(asked, [{ model: 'small', score: true, n: 1 }]);
  assert.equal(alone.status, 'pass');
  assert.deepEqual(alone.items, []);
});

test('licence check rejects tracked macOS say audio, font binaries and films/', () => {
  const root = tmpDir('lic');
  writeFileSync(join(root, 'LICENSE'), 'MIT License\n');
  writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'x', license: 'MIT' }));
  mkdirSync(join(root, 'examples', 'demo', 'voice'), { recursive: true });
  writeFileSync(join(root, 'examples', 'demo', 'voice', 'voice.json'), JSON.stringify({ l01: { provider: 'system', model: 'say:Daniel' }, l02: { provider: 'recording', model: 'recording' } }));
  writeFileSync(join(root, 'examples', 'demo', 'voice', 'l01.flac'), 'x');
  writeFileSync(join(root, 'examples', 'demo', 'voice', 'l02.flac'), 'x');
  assert.equal(licenceCheck({ root, files: ['LICENSE', 'package.json', 'examples/demo/voice/l02.flac'] }).status, 'pass');
  const bad = licenceCheck({ root, files: ['LICENSE', 'package.json', 'examples/demo/voice/l01.flac', 'fonts/foo.ttf', 'films/test/a.txt'] });
  assert.equal(bad.status, 'fail');
  assert.deepEqual(bad.items.map((i) => i.file), ['examples/demo/voice/l01.flac', 'fonts/foo.ttf', 'films/test/a.txt']);
});

test('the repository passes its size and library checks', async () => {
  assert.equal((await repoCheck('size')).status, 'pass');
  assert.equal((await repoCheck('library')).status, 'pass');
  assert.equal((await repoCheck('licence')).status, 'pass');
});

test("the kinetic-type example's numbers are the repository's own: styles and library items", () => {
  const spot = 'styles/kinetic-type/examples/scenedesk-spot/shots';
  const proof = readFileSync(join(spot, 's03.js'), 'utf8');
  const styles = readdirSync('styles', { withFileTypes: true }).filter((d) => d.isDirectory() && readdirSync(join('styles', d.name)).includes('style.json'));
  const libIndex = JSON.parse(readFileSync('library/index.json', 'utf8'));
  const counter = (key) => Number(proof.match(new RegExp(`key: '${key}', from: \\d+, to: (\\d+)`))[1]);
  assert.equal(counter('s3-c1'), styles.length);
  assert.equal(counter('s3-c2'), libIndex.length);
  // the hook's word and the lockup say the same count of styles
  const words = ['ZERO', 'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE', 'TEN', 'ELEVEN', 'TWELVE', 'THIRTEEN', 'FOURTEEN', 'FIFTEEN'];
  assert.match(readFileSync(join(spot, 's01.js'), 'utf8'), new RegExp(`text: '${words[styles.length]}'[^\\n]*\\n[^\\n]*text: 'STYLES\\.'`));
  assert.match(readFileSync(join(spot, 's06.js'), 'utf8'), new RegExp(`'${styles.length} FILM STYLES · ONE CLI'`));
});
