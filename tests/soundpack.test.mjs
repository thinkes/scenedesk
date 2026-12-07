// Task 24a: the sound pack builder, the arranger, and pack v1's sounds made in code.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { arrange } from '../audio/arrange.mjs';
import { peak, rms, SR } from '../audio/dsp.mjs';
import { synthSound } from '../audio/foley-synth.mjs';
import { buildSoundPack, splitTakes, truePeakDb } from '../audio/pack.mjs';
import { SYNTH_PACK } from '../audio/pack-v1.mjs';
import { bestVoice, synthesize } from '../audio/voice/system.mjs';
import { sha256 } from '../lib/hash.mjs';
import { readWav, writeWav } from '../lib/wav.mjs';
import { tmpDir } from './helpers/index.mjs';

const db = (x) => 20 * Math.log10(Math.max(1e-12, x));
const own = { licence: 'CC0-1.0', source: 'own-recording', author: 'scenedesk contributors' };

function threeTaps(dir, name = 'taps.wav') {
  const tap = synthSound('tap', 1);
  const gap = Math.round(0.6 * SR);
  const pcm = new Float32Array(3 * (tap.length + gap) + gap);
  for (let k = 0; k < 3; k++) pcm.set(tap.map((v) => v * (0.3 + 0.2 * k)), gap + k * (tap.length + gap));
  writeWav(join(dir, name), [pcm]);
  return name;
}

test('takes are split on silence and trimmed', async () => {
  const dir = tmpDir('src');
  const file = threeTaps(dir);
  assert.equal(splitTakes(readWav(join(dir, file)).channels[0]).length, 3);
  const { manifest } = await buildSoundPack(dir, [{ id: 'taps', category: 'paper-foley', layer: 'foley', files: [file], ...own }], { out: tmpDir('pack'), speech: false, encode: 'wav' });
  assert.equal(manifest.sounds[0].takes.length, 3);
  for (const t of manifest.sounds[0].takes) assert.ok(t.duration < 0.25, `trimmed: ${t.duration} s`);
});

test('foley takes peak at −6 dBFS ±0.5 and never pass −1 dBTP', async () => {
  const dir = tmpDir('src');
  const file = threeTaps(dir);
  const out = tmpDir('pack');
  const { manifest } = await buildSoundPack(dir, [{ id: 'taps', category: 'paper-foley', layer: 'foley', files: [file], ...own }], { out, speech: false, encode: 'wav' });
  for (const t of manifest.sounds[0].takes) {
    const pcm = readWav(join(out, t.file)).channels[0];
    assert.ok(Math.abs(db(peak(pcm)) + 6) <= 0.5, `peak ${db(peak(pcm))}`);
    assert.ok(truePeakDb(pcm) <= -1, `true peak ${truePeakDb(pcm)}`);
  }
});

test('a take with speech in it is refused; a gasp is not', async (t) => {
  if (!(await bestVoice('en'))) {
    t.skip('no system voice to speak the test sentence');
    return;
  }
  const dir = tmpDir('src');
  const { pcm } = await synthesize({ text: 'The old man lost his horse at the frontier.', language: 'en' });
  writeWav(join(dir, 'speech.wav'), [pcm]);
  await assert.rejects(buildSoundPack(dir, [{ id: 'paper-voice', category: 'paper-foley', layer: 'foley', files: ['speech.wav'], ...own }], { out: tmpDir('pack'), encode: 'wav' }), /paper-voice take 1: speech/);
  // a gasp and a breath: air through the mouth, no words
  const gasp = synthSound('air', 4);
  const breath = synthSound('air', 7);
  const both = new Float32Array(gasp.length + breath.length + SR);
  both.set(gasp, 0);
  both.set(breath.map((v) => v * 0.6), gasp.length + SR);
  writeWav(join(dir, 'gasp.wav'), [both]);
  const { manifest } = await buildSoundPack(dir, [{ id: 'gasp', category: 'body', layer: 'accent', files: ['gasp.wav'], ...own }], { out: tmpDir('pack'), encode: 'wav' });
  assert.ok(manifest.sounds.length > 0);
});

test('a source without an allowed licence is refused by name; public domain needs its url', async () => {
  const dir = tmpDir('src');
  const file = threeTaps(dir);
  await assert.rejects(buildSoundPack(dir, [{ id: 'rain-02', category: 'nature-weather', layer: 'bed', files: [file], licence: 'CC-BY-NC-4.0', source: 'freesound:1', author: 'someone' }], { out: tmpDir('pack'), speech: false }), /rain-02.*licence/);
  await assert.rejects(buildSoundPack(dir, [{ id: 'crickets', category: 'animals', layer: 'bed', files: [file], licence: 'public-domain', source: 'nps', author: 'NPS' }], { out: tmpDir('pack'), speech: false }), /url/);
  await assert.rejects(buildSoundPack(dir, [{ id: 'gull', category: 'animals', layer: 'accent', files: [file], licence: 'CC-BY-4.0', source: 'freesound:2', author: 'someone' }], { out: tmpDir('pack'), speech: false }), /attribution/);
});

test('an arranged war-drum pattern is the same bytes for the same seed', () => {
  const samples = { low: synthSound('drum', 1, { pitch: -5 }), high: synthSound('drum', 1, { pitch: 4 }) };
  const spec = SYNTH_PACK.find((e) => e.id === 'war-drums-slow').arrange.spec;
  const bytes = (seed) => sha256(Buffer.from(arrange(spec, samples, seed)[0].buffer));
  assert.equal(bytes(7), bytes(7));
  assert.notEqual(bytes(7), bytes(8));
  assert.throws(() => arrange({ bpm: 60, beats: 2, hits: [{ at: 0, sample: 'cowbell' }] }, samples), /no sample called 'cowbell'/);
});

test('bed loops join without a click', async () => {
  const dir = tmpDir('src');
  writeWav(join(dir, 'wind.wav'), [synthSound('wind', 3)]);
  const out = tmpDir('pack');
  const { manifest } = await buildSoundPack(dir, [{ id: 'wind', category: 'nature-weather', layer: 'bed', files: ['wind.wav'], ...own }], { out, speech: false, encode: 'wav' });
  const row = manifest.sounds[0];
  assert.equal(row.loop, true);
  const x = readWav(join(out, row.takes[0].file)).channels[0];
  const steps = [];
  for (let i = 1; i < x.length; i++) steps.push(Math.abs(x[i] - x[i - 1]));
  steps.sort((a, b) => a - b);
  assert.ok(Math.abs(x[0] - x[x.length - 1]) <= steps[Math.floor(steps.length * 0.999)]);
  assert.ok(Math.abs(db(rms(x)) + 26) < 0.6, `bed level ${db(rms(x))}`);
});

test('pack v1’s sounds made in code build, are CC0, cover the categories, and write their sources', async () => {
  const out = tmpDir('pack');
  const { manifest } = await buildSoundPack('.', SYNTH_PACK.slice(0, 6), { out, encode: 'opus' });
  assert.equal(manifest.sounds.length, 6);
  for (const s of manifest.sounds) {
    assert.equal(s.licence, 'CC0-1.0');
    for (const t of s.takes) assert.ok(existsSync(join(out, t.file)), t.file);
  }
  assert.ok(existsSync(join(out, 'sources.json')));
  const categories = new Set(SYNTH_PACK.map((e) => e.category));
  assert.ok(categories.size >= 11, `${categories.size} categories`);
});
