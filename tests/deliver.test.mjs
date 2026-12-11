// Tasks 27 and 27a: covers, the listening checklist, delivery, the offline build, and one-sentence mode.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { mix } from '../audio/mix.mjs';
import { master, mux } from '../audio/master.mjs';
import { voicePlan, voiceSynth } from '../audio/voice/index.mjs';
import { coverProblems } from '../checks/cover.mjs';
import { renderFilm } from '../engine/render/queue.mjs';
import { AskBudget, ensureExpressBudget, saveUserBudget } from '../lib/express.mjs';
import { deliver, build, EXPRESS_NOTICE } from '../lib/deliver.mjs';
import { loadFilm, newFilm } from '../lib/film.mjs';
import { home } from '../lib/home.mjs';
import { ledger } from '../lib/ledger.mjs';
import { writeListening } from '../lib/listening.mjs';
import { writeWav } from '../lib/wav.mjs';
import { readJson, tmpDir, tmpHome, writeJson } from './helpers/index.mjs';
import { smallFilm } from './helpers/small-film.mjs';

const SR = 48000;

test('a title crossing the 9:16 bottom safe margin fails the cover check; centred and inside passes', () => {
  const size = { w: 1080, h: 1920 };
  const safe = { top: 0.12, bottom: 0.22, left: 0.06, right: 0.14 };
  const title = (y, x = 540 - 300) => ({ id: 'cover-title', text: 'The Old Man', role: 'title', align: 'center', box: { x, y, w: 600, h: 140 } });
  assert.match(coverProblems({ texts: [title(1450)], size, safe, preset: '9:16' }).join(), /crosses the safe area/);
  assert.match(coverProblems({ texts: [title(600, 300)], size, safe, preset: '9:16' }).join(), /off centre/);
  assert.match(coverProblems({ texts: [title(600), { ...title(650), id: 'sub', text: 'a tale' }], size, safe, preset: '9:16' }).join(), /overlap/);
  assert.deepEqual(coverProblems({ texts: [title(600)], size, safe, preset: '9:16' }), []);
});

test('LISTENING.md has the hook time and every music cue', async () => {
  tmpHome();
  const dir = await smallFilm();
  const text = readFileSync(await writeListening(loadFilm(dir)), 'utf8');
  assert.match(text, /^- \[ \] 00:02 — the hook ends/m);
  assert.match(text, /^- \[ \] 00:00 — music in \(theme\)/m);
  assert.match(text, /^- \[ \] 00:04 — music out \(theme\)/m);
  assert.match(text, /^- \[ \] 00:00 — the last 5 s/m);
});

test('LISTENING.md asks about each line the speech check warned of, and each it judged to sound as written', async () => {
  tmpHome();
  const dir = await smallFilm();
  const film = loadFilm(dir);
  const line = film.timeline.lines[0];
  writeJson(join(dir, 'review', 'checks', 'speech.json'), {
    name: 'speech', status: 'warn',
    items: [{ line: line.id, expected: 'seventy', small: 'seventeen', medium: 'seventeen', inKeyPhrase: false }],
    soundAlike: [{ line: line.id, expected: 'fir', heard: 'fur', gap: -1.3 }],
  });
  const text = readFileSync(await writeListening(loadFilm(dir)), 'utf8');
  assert.match(text, new RegExp(`line ${line.id}: the speech check expected "seventy" and heard "seventeen"; is it said right\\?`));
  assert.match(text, new RegExp(`line ${line.id}: written "fir", transcribed "fur", which the speech check judged to sound the same; does it\\?`));
});

test('deliver produces the package in a path with spaces, and in express mode records the gates as skipped', async () => {
  tmpHome();
  const dir = await smallFilm('a b', tmpDir('交付 a b'));
  await renderFilm({ filmDir: dir, raster: 'software', workers: 1 });
  let film = loadFilm(dir);
  await mix(film);
  const m = await master(film);
  await mux(join(dir, 'out', 'picture.mp4'), m.out, join(dir, 'out', 'film.mp4'), { fps: 24 });
  const r = await deliver(dir, { raster: 'software' });
  film = loadFilm(dir);
  for (const f of ['a-b.mp4', 'a-b.srt', 'cover-16x9.png', 'CREDITS.md', 'LISTENING.md', 'TREATMENT.md']) assert.ok(existsSync(join(dir, 'out', f)), f);
  assert.ok(existsSync(join(dir, 'out', 'review', 'gates.json')));
  assert.ok(existsSync(join(dir, 'build.sh')));
  assert.deepEqual(r.gates.map((g) => [g.gate, g.status, g.note]), ['script', 'art', 'animatic', 'final'].map((g) => [g, 'skipped', 'express mode']));
  assert.equal(r.lastLine, EXPRESS_NOTICE);
  assert.match(r.lastLine, /no person has watched or listened/);
  assert.match(readFileSync(join(dir, 'out', 'CREDITS.md'), 'utf8'), /Theme, by scenedesk contributors, CC0-1.0/);
});

test('offline build with an uncached line names it and calls no provider', async () => {
  tmpHome();
  const dir = await smallFilm();
  const film = loadFilm(dir);
  const script = readJson(dir, 'script.json');
  script.lines = ['l01', 'l02', 'l03', 'l04'].map((id) => ({ id, chapter: 'c1', text: `Line ${id}.` }));
  writeJson(join(dir, 'script.json'), script);
  writeJson(join(dir, 'film.json'), { ...readJson(dir, 'film.json'), voice: { provider: 'system', voice: 'Nobody' } });
  rmVoiceIndex(dir);
  // l01–l03 are in the cache; l04 is not
  const plan = await voicePlan(loadFilm(dir));
  mkdirSync(join(home().cache, 'voice'), { recursive: true });
  for (const item of plan.items.filter((i) => i.line !== 'l04')) {
    writeWav(join(home().cache, 'voice', `${item.key}.wav`), [new Float32Array(SR)]);
    writeFileSync(join(home().cache, 'voice', `${item.key}.json`), JSON.stringify({ model: 'say:Nobody', words: null, duration: 1 }));
  }
  const before = readdirSync(join(home().cache, 'voice')).length;
  await assert.rejects(build(dir, { offline: true }), /l04 is not in the voice cache/);
  assert.equal(readdirSync(join(home().cache, 'voice')).length, before, 'nothing was synthesised');
  assert.equal(existsSync(join(film.dir, 'out', 'picture.mp4')), false, 'it stopped before rendering');
});

function rmVoiceIndex(dir) {
  writeFileSync(join(dir, 'voice', 'voice.json'), '{}\n');
}

test('express without a budget the user set asks once; with one, it is written into the film', async () => {
  tmpHome();
  const dir = await smallFilm();
  let film = loadFilm(dir);
  assert.throws(() => ensureExpressBudget(film), (err) => err instanceof AskBudget && err.asked === 'budget');
  saveUserBudget({ voice: 2, images: 5 });
  assert.equal(ensureExpressBudget(film), true);
  film = loadFilm(dir);
  assert.deepEqual([film.json.budget.voice, film.json.budget.images, film.json.budgetConfirmed], [2, 5, 'user settings']);
  assert.equal(ensureExpressBudget(film), false, 'asked once');
});

test('express goes ahead within the budget and records approvedBy budget; above it, it stops naming the estimate', async () => {
  tmpHome();
  saveUserBudget({ voice: 1, images: 1 });
  const dir = await smallFilm();
  writeJson(join(dir, 'film.json'), { ...readJson(dir, 'film.json'), voice: { provider: 'openai', voice: 'alloy' } });
  rmVoiceIndex(dir);
  let film = loadFilm(dir);
  ensureExpressBudget(film);
  film = loadFilm(dir);
  // a paid voice with almost no budget left: it stops before any call, naming the estimate and the budget
  writeJson(join(dir, 'film.json'), { ...film.json, budget: { voice: 0.000001, images: 1, currency: 'USD' } });
  film = loadFilm(dir);
  const plan = await voicePlan(film);
  assert.ok(plan.total > 0.000001);
  await assert.rejects(voiceSynth(film, plan.planHash, { approvedBy: 'budget' }), /estimate.*budget/);
  // within the budget: the system voice costs nothing
  writeJson(join(dir, 'film.json'), { ...film.json, voice: { provider: 'system' }, budget: { voice: 1, images: 1, currency: 'USD' } });
  film = loadFilm(dir);
  const cheap = await voicePlan(film);
  try {
    await voiceSynth(film, cheap.planHash, { approvedBy: 'budget' });
  } catch (err) {
    if (/no system voice/.test(err.message)) return; // a machine without a voice cannot make the cheap batch
    throw err;
  }
  assert.equal(ledger(loadFilm(dir)).at(-1).approvedBy, 'budget');
});

test('a profile may choose gated mode (no budget spending, no skipped gates) and set its own budget', async () => {
  const h = tmpHome();
  const { cpSync } = await import('node:fs');
  const { libRoot } = await import('../lib/home.mjs');
  const demo = JSON.parse(readFileSync(join(libRoot(), 'examples', 'profiles', 'demo-channel', 'profile.json'), 'utf8'));
  for (const [name, patch] of [['gated', { mode: 'gated' }], ['budgeted', { budget: { voice: 0.5, images: 2, currency: 'USD' } }]]) {
    cpSync(join(libRoot(), 'examples', 'profiles', 'demo-channel'), join(h.profiles, name), { recursive: true });
    writeJson(join(h.profiles, name, 'profile.json'), { ...demo, ...patch });
  }
  const gated = join(tmpDir('gated'), 'film');
  await newFilm(gated, { style: 'ink-wash', lang: 'en', profile: 'gated' });
  assert.equal(loadFilm(gated).settings.mode, 'gated');
  assert.throws(() => ensureExpressBudget(loadFilm(gated)), /gated mode.*--approve/);
  const budgeted = join(tmpDir('budgeted'), 'film');
  await newFilm(budgeted, { style: 'ink-wash', lang: 'en', profile: 'budgeted' });
  assert.equal(ensureExpressBudget(loadFilm(budgeted)), true);
  const json = readJson(budgeted, 'film.json');
  assert.deepEqual([json.budget.voice, json.budget.images, json.budgetConfirmed], [0.5, 2, 'profile']);
});

test('in one-sentence mode a plan that costs nothing goes ahead without asking for a budget', async () => {
  tmpHome();
  const dir = await smallFilm();
  writeJson(join(dir, 'film.json'), { ...readJson(dir, 'film.json'), voice: { provider: 'system' } });
  rmVoiceIndex(dir);
  const { run } = await import('../cli/commands/voice.mjs');
  let out = '';
  let err = '';
  const code = await run(['synth', dir, '--within-budget'], { stdout: { write: (s) => (out += s) }, stderr: { write: (s) => (err += s) } });
  if (code !== 0 && /system voice/.test(err)) return; // a machine with no voice of its own cannot make the line
  assert.equal(code, 0, err);
  assert.match(out, /at no cost/);
  assert.equal(readJson(dir, 'film.json').budgetConfirmed, undefined, 'no budget was asked for or set');
});

test('a film whose voice is in its own folder (as FLAC) needs nothing from the cache to rebuild', async () => {
  tmpHome();
  const dir = await smallFilm();
  writeJson(join(dir, 'film.json'), { ...readJson(dir, 'film.json'), voice: { provider: 'system', voice: 'Nobody' } });
  rmVoiceIndex(dir);
  const plan = await voicePlan(loadFilm(dir));
  assert.equal(plan.items.length, 1);
  // the voice as a committed film keeps it: voice.json with the key, the audio as FLAC
  const { spawnSync } = await import('node:child_process');
  const { rmSync } = await import('node:fs');
  const tone = join(dir, 'voice', 'tone.wav');
  writeWav(tone, [new Float32Array(SR).map((_, i) => 0.1 * Math.sin(i / 7))]);
  assert.equal(spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', tone, '-sample_fmt', 's16', join(dir, 'voice', 'l01.flac')]).status, 0);
  rmSync(tone);
  rmSync(join(dir, 'voice', 'l01.wav'), { force: true });
  writeJson(join(dir, 'voice', 'voice.json'), { l01: { key: plan.items[0].key, provider: 'system', model: 'say:Nobody', voice: 'Nobody', words: null, sampleRate: SR, duration: 1, text: 'A horse ran away.' } });
  const again = await voicePlan(loadFilm(dir));
  assert.deepEqual([again.items.length, again.cached], [0, 1]);
  const { materialize } = await import('../audio/voice/index.mjs');
  assert.deepEqual(await materialize(loadFilm(dir)), []);
  assert.ok(existsSync(join(dir, 'voice', 'l01.wav')), 'the WAV the timeline reads is decoded from the FLAC');
});

test('the voice copied again from the cache keeps the word times recognised in that same audio', async () => {
  tmpHome();
  const dir = await smallFilm();
  writeJson(join(dir, 'film.json'), { ...readJson(dir, 'film.json'), voice: { provider: 'system', voice: 'Nobody' } });
  rmVoiceIndex(dir);
  const cache = join(home().cache, 'voice');
  mkdirSync(cache, { recursive: true });
  const cacheLine = async () => {
    const { key } = (await voicePlan(loadFilm(dir))).items[0];
    writeWav(join(cache, `${key}.wav`), [new Float32Array(SR).map((_, i) => 0.1 * Math.sin(i / 7))]);
    writeJson(join(cache, `${key}.json`), { model: 'say:Nobody', words: null, duration: 1 });
    return key;
  };
  const key = await cacheLine();
  const aligned = { model: 'small', in: 0, words: [{ text: 'A', start: 0, end: 0.2 }] };
  writeJson(join(dir, 'voice', 'voice.json'), { l01: { key, provider: 'system', model: 'say:Nobody', voice: 'Nobody', words: null, sampleRate: SR, duration: 1, text: 'A horse ran away.', aligned } });
  const { materialize } = await import('../audio/voice/index.mjs');
  assert.deepEqual(await materialize(loadFilm(dir)), []);
  assert.deepEqual(readJson(dir, 'voice/voice.json').l01.aligned, aligned, 'the same audio is not recognised again');
  // a new text is a new audio: what was recognised in the old one goes with it
  const script = readJson(dir, 'script.json');
  script.lines[0].text = 'A horse ran away at dawn.';
  writeJson(join(dir, 'script.json'), script);
  const next = await cacheLine();
  assert.notEqual(next, key);
  assert.deepEqual(await materialize(loadFilm(dir)), []);
  const entry = readJson(dir, 'voice/voice.json').l01;
  assert.deepEqual([entry.key, entry.aligned], [next, undefined]);
});

test('a line taken out of the script leaves no made voice behind, but a person keeps their recording', async () => {
  tmpHome();
  const dir = await smallFilm();
  writeJson(join(dir, 'film.json'), { ...readJson(dir, 'film.json'), voice: { provider: 'system', voice: 'Nobody' } });
  rmVoiceIndex(dir);
  const plan = await voicePlan(loadFilm(dir));
  const tone = [new Float32Array(SR).map((_, i) => 0.1 * Math.sin(i / 7))];
  const made = (text) => ({ key: plan.items[0].key, provider: 'system', model: 'say:Nobody', voice: 'Nobody', words: null, sampleRate: SR, duration: 1, text });
  // l01 is in the script; l02 was cut from it after it was voiced; r01, a recording, was cut too
  for (const id of ['l01', 'l02', 'r01']) writeWav(join(dir, 'voice', `${id}.wav`), tone);
  writeFileSync(join(dir, 'voice', 'l02.flac'), 'a FLAC kept at delivery');
  writeJson(join(dir, 'voice', 'voice.json'), {
    l01: made('A horse ran away.'),
    l02: { ...made('His neighbours came.'), key: 'cut' },
    r01: { provider: 'recording', model: 'recording', words: null, sampleRate: SR, duration: 1, text: 'Read by a person.' },
  });
  const { materialize } = await import('../audio/voice/index.mjs');
  assert.deepEqual(await materialize(loadFilm(dir)), []);
  assert.deepEqual(Object.keys(readJson(dir, 'voice/voice.json')).sort(), ['l01', 'r01']);
  assert.deepEqual(['l01.wav', 'l02.wav', 'l02.flac', 'r01.wav'].map((f) => existsSync(join(dir, 'voice', f))), [true, false, false, true]);
});
