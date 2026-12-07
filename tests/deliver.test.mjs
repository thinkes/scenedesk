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

/** A small film with one spoken line (a tone), a timeline and a score: everything but the picture. */
async function smallFilm(name = 'film', root = tmpDir('deliver')) {
  const dir = join(root, name);
  await newFilm(dir, { style: 'ink-wash', lang: 'en' });
  const json = readJson(dir, 'film.json');
  json.size = [480, 270];
  writeJson(join(dir, 'film.json'), json);
  writeJson(join(dir, 'script.json'), { title: 'A test', language: 'en', chapters: [{ id: 'c1', title: 'One' }], lines: [{ id: 'l01', chapter: 'c1', text: 'A horse ran away.', marks: [{ kind: 'hook', phrase: 'ran away' }] }] });
  mkdirSync(join(dir, 'voice'), { recursive: true });
  const line = new Float32Array(2 * SR);
  for (let i = 0; i < line.length; i++) line[i] = 0.1 * Math.sin((2 * Math.PI * 180 * i) / SR + 3 * Math.sin((2 * Math.PI * 5 * i) / SR));
  writeWav(join(dir, 'voice', 'l01.wav'), [line]);
  writeJson(join(dir, 'voice', 'voice.json'), { l01: { provider: 'recording', model: 'recording', words: null, sampleRate: SR, duration: 2, text: 'A horse ran away.' } });
  writeJson(join(dir, 'timeline.json'), {
    version: 1, duration: 4, gaps: { lead: 0.5, line: 0.25, chapter: 0.8, tail: 1.5 },
    lines: [{ id: 'l01', chapter: 'c1', text: 'A horse ran away.', start: 0.5, end: 2.5, in: 0, audio: 'voice/l01.wav', words: [{ text: 'A', start: 0.5, end: 0.7 }, { text: 'horse', start: 0.7, end: 1.3 }, { text: 'ran', start: 1.3, end: 1.8 }, { text: 'away', start: 1.8, end: 2.5 }] }],
    chapters: [{ id: 'c1', title: 'One', start: 0.5, end: 2.5 }],
    marks: [{ kind: 'hook', line: 'l01', phrase: 'ran away', start: 1.3, end: 2.5 }],
  });
  writeJson(join(dir, 'music', 'cues.json'), [{ id: 'theme', file: 'music/theme.wav', from: 0, to: 'film.end', at: 0, gainDb: -8, why: 'a test', meaning: 'calm' }]);
  writeJson(join(dir, 'music', 'licenses.json'), { 'music/theme.wav': { title: 'Theme', author: 'scenedesk contributors', licence: 'CC0-1.0', url: '', attribution: '' } });
  const theme = new Float32Array(4 * SR);
  for (let i = 0; i < theme.length; i++) theme[i] = 0.05 * Math.sin((2 * Math.PI * 220 * i) / SR);
  writeWav(join(dir, 'music', 'theme.wav'), [theme, theme]);
  return dir;
}

test('LISTENING.md has the hook time and every music cue', async () => {
  tmpHome();
  const dir = await smallFilm();
  const text = readFileSync(await writeListening(loadFilm(dir)), 'utf8');
  assert.match(text, /^- \[ \] 00:02 — the hook ends/m);
  assert.match(text, /^- \[ \] 00:00 — music in \(theme\)/m);
  assert.match(text, /^- \[ \] 00:04 — music out \(theme\)/m);
  assert.match(text, /^- \[ \] 00:00 — the last 5 s/m);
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

test('deliver skips exporting FLAC for macOS say voices and notes the Apple SLA restriction in CREDITS.md', async () => {
  tmpHome();
  const dir = await smallFilm('say-draft', tmpDir('deliver-say'));
  writeJson(join(dir, 'voice', 'voice.json'), { l01: { provider: 'system', model: 'say:Daniel', voice: 'Daniel', words: null, sampleRate: SR, duration: 2, text: 'A horse ran away.' } });
  await renderFilm({ filmDir: dir, raster: 'software', workers: 1 });
  const film = loadFilm(dir);
  await mix(film);
  const m = await master(film);
  await mux(join(dir, 'out', 'picture.mp4'), m.out, join(dir, 'out', 'film.mp4'), { fps: 24 });
  await deliver(dir, { raster: 'software' });
  assert.equal(existsSync(join(dir, 'voice', 'l01.flac')), false, 'macOS say audio is not archived as FLAC');
  assert.match(readFileSync(join(dir, 'out', 'CREDITS.md'), 'utf8'), /Apple macOS SLA forbids public sharing or redistribution/);
});
