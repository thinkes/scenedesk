// Tasks 24–25: sounds made in code, foley placement, ducking, beds, the composed score, the mix, mastering and
// the final mux.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { planBeds, renderBeds } from '../audio/beds.mjs';
import { gridSections, compose, MOODS, NARRATED_RMS_DB, sectionsOf } from '../audio/compose.mjs';
import { beatTimeline } from '../audio/beats.mjs';
import { peak, peakTime, rms, SR } from '../audio/dsp.mjs';
import { bedGain, duckGain } from '../audio/ducking.mjs';
import { placeFoley } from '../audio/foley.mjs';
import { LOOPS, SYNTH_KINDS, synthSound } from '../audio/foley-synth.mjs';
import { master, mux } from '../audio/master.mjs';
import { levelVoice, mix, speechLevel } from '../audio/mix.mjs';
import { composeScore, readMusicCues, scoreBasis } from '../audio/music.mjs';
import { resolveSound } from '../audio/sounds.mjs';
import { measureLoudness, probeDuration, runFfmpeg } from '../lib/ffmpeg.mjs';
import { loadFilm, newFilm } from '../lib/film.mjs';
import { readWav, writeWav } from '../lib/wav.mjs';
import { readJson, tmpDir, tmpHome, writeJson } from './helpers/index.mjs';
import { needs } from './helpers/needs.mjs';

const db = (x) => 20 * Math.log10(Math.max(1e-12, x));
const near = (a, b, eps) => Math.abs(a - b) <= eps;

test('every sound made in code is finite, audible, inside full scale, and the same for the same seed', () => {
  for (const kind of SYNTH_KINDS) {
    const a = synthSound(kind, 1);
    const b = synthSound(kind, 1);
    const c = synthSound(kind, 2);
    assert.ok(a.length > SR * 0.1, `${kind} is ${a.length} samples`);
    assert.ok(a.every(Number.isFinite), `${kind} has a NaN`);
    assert.ok(a.every((v) => Math.abs(v) <= 1), `${kind} clips`);
    assert.ok(rms(a) > 10 ** (-70 / 20), `${kind} is silent`);
    assert.deepEqual(a, b, `${kind} is not deterministic`);
    if (!['heartbeat', 'tick', 'beep'].includes(kind)) assert.notDeepEqual(a, c, `${kind}: seed 2 gives the same sound`);
  }
  assert.throws(() => synthSound('trumpet', 1), /no synth sound called 'trumpet'/);
});

test('loops join without a click, and room tone sits near −60 dBFS', () => {
  for (const kind of LOOPS) {
    const x = synthSound(kind, 1);
    const steps = [];
    for (let i = 1; i < x.length; i++) steps.push(Math.abs(x[i] - x[i - 1]));
    steps.sort((p, q) => p - q);
    const p999 = steps[Math.floor(steps.length * 0.999)];
    const seam = Math.abs(x[0] - x[x.length - 1]);
    assert.ok(seam <= p999, `${kind}: the seam ${seam} is bigger than 99.9 % of steps (${p999})`);
    // and the level across the seam matches the level inside
    const w = SR / 10;
    const across = Float32Array.from([...x.subarray(x.length - w), ...x.subarray(0, w)]);
    assert.ok(Math.abs(db(rms(across)) - db(rms(x))) < 4, `${kind}: level changes across the seam`);
  }
  assert.ok(near(db(rms(synthSound('room', 1))), -60, 0.5));
});

test('a heartbeat beats at its rate, and can slow down', () => {
  const beats = (x) => {
    let n = 0;
    let last = -Infinity;
    for (let i = 0; i < x.length; i++) {
      if (Math.abs(x[i]) > 0.2 && i - last > SR * 0.3) {
        n++;
        last = i;
      }
    }
    return n;
  };
  assert.equal(beats(synthSound('heartbeat', 1, { bpm: 60, seconds: 6 })), 6);
  assert.equal(beats(synthSound('heartbeat', 1, { bpm: 120, seconds: 6 })), 12);
  assert.ok(beats(synthSound('heartbeat', 1, { bpm: 120, to: 40, seconds: 6 })) < 12);
});

test('ducking: −12 dB from 0.15 s before a line to 0.35 s after, raised-cosine ramps; beds −6 dB', () => {
  const timeline = { duration: 20, lines: [{ id: 'a', start: 2, end: 4, audio: 'x' }, { id: 'b', start: 12, end: 13, audio: 'y' }] };
  const g = duckGain(timeline);
  assert.equal(g(0.5), 0);
  assert.equal(g(1.85), -12);
  assert.equal(g(3), -12);
  assert.equal(g(4.35), -12);
  assert.ok(near(g(1.85 - 0.125), -6, 1e-9), `half way down the ramp: ${g(1.725)}`);
  assert.ok(near(g(4.35 + 0.125), -6, 1e-9));
  assert.equal(g(4.35 + 0.26), 0);
  assert.equal(g(8), 0);
  assert.equal(bedGain(timeline)(3), -6);
  // two lines close together stay down between them
  const close = duckGain({ duration: 10, lines: [{ start: 1, end: 2, audio: 'x' }, { start: 2.4, end: 3, audio: 'y' }] });
  assert.equal(close(2.2), -12);
});

test('foley: the loudest moment lands one frame after its event; spacing, variants and stings', () => {
  const takes = () => [{ peak: 0.1 }, { peak: 0.12 }, { peak: 0.08 }];
  const cues = {
    brush: { sound: 'synth:brush', gainDb: -20, minSpacing: 0.35 },
    lightning: { sound: 'synth:thunder', gainDb: -12, minSpacing: 2, layer: 'sting' },
  };
  const events = [
    { t: 1, type: 'brush' }, { t: 1.2, type: 'brush' }, { t: 1.5, type: 'brush' }, { t: 3, type: 'unknown' },
    { t: 4, type: 'lightning' }, { t: 7, type: 'lightning' }, { t: 10, type: 'lightning' },
  ];
  const placed = placeFoley(events, cues, { fps: 24, seed: 5, takes, stings: { perFilm: 2 } });
  const brushes = placed.filter((p) => p.type === 'brush');
  assert.deepEqual(brushes.map((p) => p.t), [1, 1.5], 'the brush at 1.2 s is too close to the one at 1 s');
  for (const p of brushes) assert.ok(near(p.peak, p.t + 1 / 24, 1e-9), `peak ${p.peak} for an event at ${p.t}`);
  assert.equal(placed.filter((p) => p.type === 'lightning').length, 2, 'at most two stings');
  assert.ok(!placed.some((p) => p.type === 'unknown'));
  assert.deepEqual(placeFoley(events, cues, { fps: 24, seed: 5, takes, stings: { perFilm: 2 } }), placed);
  assert.notDeepEqual(placeFoley(events, cues, { fps: 24, seed: 6, takes, stings: { perFilm: 2 } }).map((p) => p.gainDb), placed.map((p) => p.gainDb));
  for (const p of placed) assert.ok(Math.abs(p.gainDb - cues[p.type].gainDb) <= 1.5);
});

test('a synth sound resolves to its takes with their peaks; loops to one take', async () => {
  const brush = await resolveSound('synth:brush');
  assert.equal(brush.takes.length, 3);
  for (const take of brush.takes) assert.ok(near(take.peak, peakTime(take.pcm), 1e-9));
  const room = await resolveSound('synth:room');
  assert.equal(room.loop, true);
  assert.equal(room.takes.length, 1);
  const beat = await resolveSound('synth:heartbeat?bpm=90&seconds=2');
  assert.equal(beat.takes[0].pcm.length, 2 * SR);
  await assert.rejects(resolveSound('drum'), /synth:<kind>, pack:<id> or user:<id>/);
  tmpHome();
  await assert.rejects(resolveSound('user:door-creak'), /put its takes in/);
});

test('beds: room tone under the film, weather from the shots, faded and ducked', async () => {
  const film = { settings: { sound: { bed: 'synth:room' } }, style: { json: { atmosphere: { snow: { bed: 'synth:wind' } } } } };
  const beds = planBeds(film, [{ id: 's01', start: 0, end: 4, air: [] }, { id: 's02', start: 4, end: 8, air: ['snow'] }, { id: 's03', start: 8, end: 10, air: ['snow'] }]);
  assert.deepEqual(beds.map((b) => b.sound), ['synth:room', 'synth:wind']);
  assert.equal(beds[1].from, 3.2, 'the wind is heard before its shot');
  assert.equal(beds[1].to, 10.3, 'and carries on through the next snowy shot');
  const timeline = { duration: 10, lines: [{ id: 'l', start: 5, end: 7, audio: 'x' }] };
  const resolved = new Map();
  for (const b of beds) resolved.set(b.sound, await resolveSound(b.sound));
  const [L] = renderBeds(beds, timeline, (s) => resolved.get(s));
  const [open] = renderBeds(beds, { duration: 10, lines: [] }, (s) => resolved.get(s));
  const at = (x, a, b) => db(rms(x, Math.round(a * SR), Math.round(b * SR)));
  assert.ok(near(at(L, 5.5, 6.5) - at(open, 5.5, 6.5), -6, 0.05), 'ducked 6 dB under the line');
  assert.ok(near(at(L, 8.5, 9.3), at(open, 8.5, 9.3), 1e-6), 'and not after it');
  assert.ok(at(open, 0, 0.05) < at(open, 1.5, 2) - 10, 'the room fades in');
});

test('a composed score knows the timeline it was made to: a moved line, a new mood or seed is another basis', () => {
  const tl = { duration: 10, lines: [{ id: 'l01', chapter: 'c1', start: 0.5, end: 3 }], chapters: [{ id: 'c1', start: 0.5, end: 3 }] };
  const basis = scoreBasis(tl, 'calm', 7);
  assert.equal(scoreBasis(structuredClone(tl), 'calm', 7), basis);
  const moved = structuredClone(tl);
  moved.lines[0].end = 3.4; // the line said again, a little longer
  assert.notEqual(scoreBasis(moved, 'calm', 7), basis);
  assert.notEqual(scoreBasis(tl, 'wonder', 7), basis);
  assert.notEqual(scoreBasis(tl, 'calm', 8), basis);
  // a step the music rings on, moved, is another basis; a mark the music does not follow is not
  const stepped = { ...structuredClone(tl), marks: [{ kind: 'step', name: 'milestone-1989', start: 9.12, end: 9.77 }] };
  const steppedBasis = scoreBasis(stepped, 'calm', 7);
  assert.notEqual(steppedBasis, basis);
  const later = structuredClone(stepped);
  later.marks[0].start = 10.99;
  assert.notEqual(scoreBasis(later, 'calm', 7), steppedBasis);
  const hooked = structuredClone(stepped);
  hooked.marks.push({ kind: 'hook', phrase: 'one street', start: 0.5, end: 2 });
  assert.equal(scoreBasis(hooked, 'calm', 7), steppedBasis);
});

test('a composed score: the timeline’s length, one section per chapter, the same for the same seed', () => {
  const timeline = {
    duration: 24,
    lines: [{ id: 'a', start: 2, end: 6 }, { id: 'b', start: 6.3, end: 10 }, { id: 'c', start: 11, end: 20 }],
    chapters: [{ id: 'c1', start: 2, end: 10 }, { id: 'c2', start: 11, end: 20 }],
  };
  assert.deepEqual(sectionsOf(timeline).map((s) => s.kind), ['open', 'chapter', 'chapter', 'close']);
  for (const mood of Object.keys(MOODS)) {
    const a = compose(timeline, { mood, seed: 3 });
    assert.equal(a.left.length, 24 * SR);
    assert.ok(a.left.every(Number.isFinite) && a.right.every(Number.isFinite), mood);
    // a narrated film's score sits at one loudness under the voice, never peaking above -3 dBFS
    const p = Math.max(peak(a.left), peak(a.right));
    assert.ok(db(p) <= -3 + 0.05, `${mood} peaks at ${db(p)}`);
    const level = db(Math.sqrt((rms(a.left) ** 2 + rms(a.right) ** 2) / 2));
    assert.ok(near(level, NARRATED_RMS_DB, 0.1) || near(db(p), -3, 0.05), `${mood} sits at ${level} dB`);
    assert.ok(db(rms(a.left, 3 * SR, 9 * SR)) > -40, `${mood} is audible`);
    assert.notDeepEqual(a.left.subarray(0, SR * 4), a.right.subarray(0, SR * 4), `${mood} is stereo`);
  }
  assert.deepEqual(compose(timeline, { seed: 3 }).left, compose(timeline, { seed: 3 }).left);
  assert.notDeepEqual(compose(timeline, { seed: 4 }).left, compose(timeline, { seed: 3 }).left);
  assert.throws(() => compose(timeline, { mood: 'jazzy' }), /no mood called 'jazzy'/);
});

test('under a voice, a dense loop and a sparse pentatonic score sit at the same loudness; a voiceless score keeps its own', () => {
  const narrated = {
    duration: 30,
    lines: [{ id: 'a', start: 1, end: 9 }, { id: 'b', start: 10, end: 19 }, { id: 'c', start: 20, end: 28 }],
    chapters: [{ id: 'c1', start: 1, end: 19 }, { id: 'c2', start: 20, end: 28 }],
  };
  const level = (x) => db(Math.sqrt((rms(x.left) ** 2 + rms(x.right) ** 2) / 2));
  const levels = ['pentatonic', 'doc-pulse', 'groove', 'chamber-whimsy', 'cinematic', 'chrono-pulse'].map((world) => level(compose(narrated, { mood: 'calm', world, seed: 2 })));
  assert.ok(Math.max(...levels) - Math.min(...levels) < 2, `levels under a voice: ${levels.map((l) => l.toFixed(1)).join(', ')}`);
  // a breath before the second chapter: the score falls away just before the turn
  const doc = compose(narrated, { mood: 'calm', world: 'doc-pulse', seed: 2 });
  assert.ok(db(rms(doc.left, 19.8 * SR, 20 * SR)) < db(rms(doc.left, 16 * SR, 18.5 * SR)) - 8, 'a breath before the turn');
  const voiceless = compose({ duration: 12, lines: [] }, { mood: 'calm', world: 'doc-pulse', seed: 2 });
  assert.ok(near(db(Math.max(peak(voiceless.left), peak(voiceless.right))), -3, 0.05), 'a voiceless score is the soundtrack, at full level');
});

test('a voiceless film cut to a beat grid gets a score at its tempo: a pulse on the beats, the cadence on the last two bars', () => {
  const timeline = beatTimeline({ bpm: 120, duration: 20 });
  assert.deepEqual(gridSections(timeline).map((s) => [s.kind, s.from, s.to]), [['open', 0, 2], ['chapter', 2, 16], ['close', 16, 20]]);
  const a = compose(timeline, { mood: 'bright', seed: 5 });
  assert.equal(a.left.length, 20 * SR);
  assert.deepEqual(a.plan.map((s) => s.section), ['open', 'chapter', 'close']);
  assert.deepEqual(compose(timeline, { mood: 'bright', seed: 5 }).left, a.left);
  // the pulse: the music is louder just after each beat than just after each off-beat, in every mood; a score at its
  // mood's own tempo is not
  const beats = timeline.beats.filter((t) => t > 0.5 && t < 15.5);
  const onset = (x, t) => rms(x, Math.round(t * SR), Math.round((t + 0.04) * SR));
  const ratio = (x) => beats.reduce((s, t) => s + onset(x, t), 0) / beats.reduce((s, t) => s + onset(x, t + 0.25), 0);
  for (const mood of Object.keys(MOODS)) assert.ok(ratio(compose(timeline, { mood, seed: 5 }).left) > 1.25, `${mood}: the beats are heard`);
  assert.ok(ratio(compose({ duration: 20, lines: [], chapters: [] }, { mood: 'bright', seed: 5 }).left) < 1.2, 'without a grid, no pulse on it');
  // in at once and still sounding under the lockup, not faded over its last three seconds
  assert.ok(db(rms(a.left, 0, Math.round(0.5 * SR))) > -50, 'the music starts with the hook');
  assert.ok(db(rms(a.left, 17 * SR, 18.5 * SR)) > -40, 'the cadence rings under the lockup');
});

test('composing the score again keeps the span, fades and level the film gave its cue', async () => {
  const dir = await soundFilm();
  await composeScore(loadFilm(dir), { mood: 'calm' });
  const cues = readJson(dir, 'music', 'cues.json');
  Object.assign(cues[0], { to: 'l01.end', fadeOut: 1.5, gainDb: -9 });
  writeJson(join(dir, 'music', 'cues.json'), cues);
  const { cue } = await composeScore(loadFilm(dir), { mood: 'sorrow' });
  assert.deepEqual([cue.to, cue.fadeOut, cue.gainDb], ['l01.end', 1.5, -9]);
  assert.equal(cue.composed.mood, 'sorrow');
  assert.equal((await composeScore(loadFilm(dir), { mood: 'sorrow', gainDb: -4 })).cue.gainDb, -4, 'a level given now wins');
});

test('voice levelling brings a quiet line and a loud line to the same speech level', () => {
  const n = 6 * SR;
  const v = new Float32Array(n);
  for (let i = SR; i < 2 * SR; i++) v[i] = 0.05 * Math.sin((2 * Math.PI * 200 * i) / SR);
  for (let i = 3 * SR; i < 5 * SR; i++) v[i] = 0.4 * Math.sin((2 * Math.PI * 200 * i) / SR);
  const timeline = { lines: [{ start: 1, end: 2, audio: 'a' }, { start: 3, end: 5, audio: 'b' }] };
  const out = levelVoice(v, timeline);
  const a = speechLevel(out, 1.1 * SR, 1.9 * SR);
  const b = speechLevel(out, 3.1 * SR, 4.9 * SR);
  assert.ok(near(a, -20, 0.6) && near(b, -20, 0.6), `${a} and ${b}`);
});

async function soundFilm() {
  tmpHome();
  const dir = join(tmpDir('sound'), 'film');
  await newFilm(dir, { style: 'ink-wash', lang: 'en' });
  mkdirSync(join(dir, 'voice'), { recursive: true });
  // a voice line: a tone with a little vibrato standing in for speech, from 1 s to 3 s
  const line = new Float32Array(2 * SR);
  for (let i = 0; i < line.length; i++) line[i] = 0.1 * Math.sin((2 * Math.PI * 180 * i) / SR + 3 * Math.sin((2 * Math.PI * 5 * i) / SR));
  writeWav(join(dir, 'voice', 'l01.wav'), [line]);
  writeJson(join(dir, 'timeline.json'), { duration: 6, lines: [{ id: 'l01', start: 1, end: 3, in: 0, audio: 'voice/l01.wav', words: [{ text: 'tone', start: 1, end: 3 }] }], chapters: [{ id: 'c1', start: 1, end: 3 }] });
  return dir;
}

test('the mix: four stems and a premaster; the score ducks under the line; music needs a licence and a why', { skip: needs('ffmpeg') }, async () => {
  const dir = await soundFilm();
  let film = loadFilm(dir);
  const { cue } = await composeScore(film, { mood: 'calm' });
  assert.equal(cue.file, 'music/score.wav');
  assert.equal(readJson(dir, 'music', 'licenses.json')['music/score.wav'].licence, 'CC0-1.0');
  film = loadFilm(dir);
  const facts = { events: [{ t: 0.5, type: 'brush' }, { t: 4.2, type: 'seal' }, { t: 4.5, type: 'transition:ink-bloom' }], shots: [{ id: 's01', start: 0, end: 6, air: ['snow'] }] };
  const result = await mix(film, { facts });
  assert.equal(result.foley, 3);
  assert.equal(result.music, 1);
  for (const stem of result.stems) assert.ok(existsSync(stem), stem);
  const pre = readWav(result.out);
  assert.equal(pre.channels.length, 2);
  assert.equal(pre.channels[0].length, 6 * SR);
  const voice = readWav(join(dir, 'mix', 'voice.wav')).channels[0];
  assert.ok(near(speechLevel(voice, 1.2 * SR, 2.8 * SR), -20, 0.6));
  const score = readWav(join(dir, 'music', 'score.wav')).channels[0];
  const music = readWav(join(dir, 'mix', 'music.wav')).channels[0];
  const underDuck = db(rms(music, 1.5 * SR, 2.5 * SR)) - db(rms(score, 1.5 * SR, 2.5 * SR));
  const aroundDuck = db(rms(music, 4.0 * SR, 4.6 * SR)) - db(rms(score, 4.0 * SR, 4.6 * SR));
  assert.ok(underDuck < aroundDuck - 11.5, `music ducking under the line ${underDuck.toFixed(2)} dB vs after it ${aroundDuck.toFixed(2)} dB`);
  const foley = JSON.parse(await (await import('node:fs/promises')).readFile(join(dir, 'sound', 'foley.json'), 'utf8'));
  assert.deepEqual(foley.map((f) => f.type), ['brush', 'seal', 'transition:ink-bloom']);
  // the animatic preview leaves the foley out
  const preview = await mix(film, { facts, animatic: true });
  assert.ok(preview.out.endsWith('preview.wav'));
  assert.equal(preview.foley, 0);

  // a cue with no reason, then a file with no licence, are refused
  writeJson(join(dir, 'music', 'cues.json'), [{ id: 'x', file: 'music/score.wav', from: 0, to: 6 }]);
  assert.throws(() => readMusicCues(loadFilm(dir)), /needs a why and a meaning/);
  writeJson(join(dir, 'music', 'cues.json'), [{ id: 'x', file: 'music/score.wav', from: 0, to: 6, why: 'w', meaning: 'm' }]);
  writeJson(join(dir, 'music', 'licenses.json'), {});
  assert.throws(() => readMusicCues(loadFilm(dir)), /has no licence entry/);
});

test('mastering reaches −14 LUFS with the true peak at or under −1 dBTP; the mux copies the picture', { skip: needs('ffmpeg') }, async () => {
  const dir = await soundFilm();
  const film = loadFilm(dir);
  await composeScore(film, { mood: 'tension' });
  await mix(loadFilm(dir), { facts: { events: [], shots: [] } });
  const r = await master(loadFilm(dir));
  assert.ok(near(r.after.integrated, -14, 0.5), `${r.after.integrated} LUFS`);
  assert.ok(r.after.truePeak <= -1, `${r.after.truePeak} dBTP`);
  const m = await measureLoudness(r.out);
  assert.ok(near(m.integrated, -14, 0.5));

  // a 6 s picture, as `scenedesk render` would leave it
  const picture = join(dir, 'out', 'picture.mp4');
  await (await import('node:fs/promises')).mkdir(join(dir, 'out'), { recursive: true });
  await runFfmpeg(['-y', '-f', 'lavfi', '-i', 'testsrc2=size=320x180:rate=24:duration=6', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', picture]);
  const out = await mux(picture, r.out, join(dir, 'out', 'film.mp4'), { fps: 24 });
  const { stdout } = await runFfmpeg(['-v', 'error', '-show_entries', 'stream=codec_type,codec_name', '-of', 'csv=p=0', out], { tool: 'ffprobe' });
  assert.deepEqual(stdout.toString().trim().split('\n').sort(), ['aac,audio', 'h264,video']);
  assert.ok(near(await probeDuration(out), 6, 0.05));
  // a picture that does not match the sound is refused
  const short = join(dir, 'out', 'short.mp4');
  await runFfmpeg(['-y', '-f', 'lavfi', '-i', 'testsrc2=size=320x180:rate=24:duration=4', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', short]);
  await assert.rejects(mux(short, r.out, join(dir, 'out', 'bad.mp4')), /must match to within one frame/);
});
