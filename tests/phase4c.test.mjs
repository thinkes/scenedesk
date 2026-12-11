// Phase 4C: voice delivery & multi-speaker voices, per-genre gaps & music ducking, explainer hook warning,
// reconstruction check, eye-trace check, storyboard contact sheet, subtitle clause joining, camera focus +
// rack-focus preset, vertical 9:16 default subtitle burn-in, 9:16 stacked side-by-side, and genre precedence.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { planBeds } from '../audio/beds.mjs';
import { WORLDS, compose } from '../audio/compose.mjs';
import { bundledFx, bundledSamples, sampleChord, sampleFx, sampleHit, sampleNote } from '../audio/sampler.mjs';
import { resolveSound } from '../audio/sounds.mjs';
import { rms, SR } from '../audio/dsp.mjs';
import { renderMusic } from '../audio/music.mjs';
import { resolveLineVoice, voiceKey, voicePlan } from '../audio/voice/index.mjs';
import { eyeTraceCheck } from '../checks/eye-trace.mjs';
import { hookCheck } from '../checks/hook.mjs';
import { readingCheck } from '../checks/reading.mjs';
import { isReconstructionEntry, reconstructionCheck } from '../checks/reconstruction.mjs';
import { contactTimes, makeStoryboard } from '../engine/render/storyboard.mjs';
import { cameraAt, focusBlur, layerTransform } from '../engine/runtime/camera.js';
import { createKit } from '../engine/runtime/kit.js';
import { buildCues } from '../engine/subtitles/cues.mjs';
import { loadFilm, newFilm } from '../lib/film.mjs';
import { initProfile } from '../lib/profile.mjs';
import { checkScript } from '../lib/script.mjs';
import { GENRE_GAPS, GENRE_MUSIC_DUCK, genreLayer } from '../lib/settings.mjs';
import { writeWav } from '../lib/wav.mjs';
import { sideBySide } from '../techniques/side-by-side/index.js';
import { tmpDir } from './helpers/index.mjs';

const db = (x) => 20 * Math.log10(Math.max(1e-12, x));

test('voice delivery maps to OpenAI instructions / Volcano context, keys cache per line, and validates speakers', async () => {
  const prevHome = process.env.SCENEDESK_HOME;
  process.env.SCENEDESK_HOME = tmpDir('p4c-voice-home');
  try {
    const dir = join(tmpDir('p4c-voice'), 'dialogue');
    await newFilm(dir, { style: 'ink-wash', lang: 'en' });
    const fj = JSON.parse(readFileSync(join(dir, 'film.json'), 'utf8'));
    fj.voice = { provider: 'openai', voice: 'sage', settings: { instructions: 'Calm narrator.' } };
    fj.voices = {
      guest: { provider: 'volcengine', voice: 'zh_female_test', settings: { resource: 'seed-tts-2.0' } },
      draft: { provider: 'system', voice: 'Samantha', settings: {} },
    };
    writeFileSync(join(dir, 'film.json'), `${JSON.stringify(fj, null, 2)}\n`);

    const script = {
      title: 'Dialogue',
      language: 'en',
      chapters: [{ id: 'c1', title: 'One' }],
      lines: [
        { id: 'l01', chapter: 'c1', text: 'Rain falls outside.', delivery: 'slower, almost a whisper' },
        { id: 'l02', chapter: 'c1', text: 'Rain falls outside.' },
        { id: 'l03', chapter: 'c1', speaker: 'guest', text: 'I remember that street.', delivery: 'warm and wistful' },
        { id: 'l04', chapter: 'c1', speaker: 'draft', text: 'Local draft.', delivery: 'urgent' },
      ],
    };
    checkScript(script, 'script.json', { voices: fj.voices });
    assert.throws(
      () => checkScript({ ...script, lines: [{ id: 'l99', chapter: 'c1', speaker: 'ghost', text: 'Hi.' }] }, 'script.json', { voices: fj.voices }),
      /speaker 'ghost'.*no voice/,
    );
    writeFileSync(join(dir, 'script.json'), `${JSON.stringify(script, null, 2)}\n`);

    const film = loadFilm(dir);
    const v1 = resolveLineVoice(film, script.lines[0], fj.voice);
    const v2 = resolveLineVoice(film, script.lines[1], fj.voice);
    const v3 = resolveLineVoice(film, script.lines[2], fj.voice);
    const v4 = resolveLineVoice(film, script.lines[3], fj.voice);
    assert.match(v1.voice.settings.instructions, /Calm narrator\. slower, almost a whisper/);
    assert.notEqual(voiceKey({ ...v1.voice, text: 'Rain falls outside.' }), voiceKey({ ...v2.voice, text: 'Rain falls outside.' }));
    assert.equal(v3.voice.settings.context, 'warm and wistful');
    assert.equal(v4.ignoredDelivery, true);

    const plan = await voicePlan(film);
    assert.deepEqual(plan.ignoredDelivery, ['l04']);
    assert.equal(plan.items.length, 4);
  } finally {
    if (prevHome === undefined) delete process.env.SCENEDESK_HOME;
    else process.env.SCENEDESK_HOME = prevHome;
  }
});

test('genre gaps, vertical 9:16 default subtitle burnIn, and profile-beats-style genre precedence', async () => {
  const prevHome = process.env.SCENEDESK_HOME;
  process.env.SCENEDESK_HOME = tmpDir('p4c-prec-home');
  try {
    initProfile('doc-channel', { genre: 'documentary', language: 'en' });
    // Style is kinetic-type (commercial), profile is documentary: profile wins over style!
    const dir1 = join(tmpDir('p4c-prec1'), 'a');
    const f1 = await newFilm(dir1, { style: 'kinetic-type', profile: 'doc-channel' });
    assert.equal(f1.json.genre, undefined, 'film.json does not lock style genre over profile');
    assert.equal(f1.settings.genre, 'documentary');
    assert.deepEqual(f1.settings.gaps, GENRE_GAPS.documentary);
    assert.equal(f1.settings.sound.music.duck, GENRE_MUSIC_DUCK.documentary);

    // Explicit --genre beats profile
    const dir2 = join(tmpDir('p4c-prec2'), 'b');
    const f2 = await newFilm(dir2, { style: 'kinetic-type', profile: 'doc-channel', genre: 'cinema' });
    assert.equal(f2.json.genre, 'cinema');
    assert.equal(f2.settings.genre, 'cinema');
    assert.deepEqual(f2.settings.gaps, GENRE_GAPS.cinema);

    // A film no layer gives a genre (an explainer style, no profile genre) is an explainer: a 2 s hold at the end
    const dir4 = join(tmpDir('p4c-expl'), 'e');
    const f4 = await newFilm(dir4, { style: 'ink-wash' });
    assert.equal(f4.json.genre, undefined);
    assert.equal(f4.settings.genre, 'explainer');
    assert.deepEqual(f4.settings.gaps, GENRE_GAPS.explainer);
    assert.equal(f4.settings.checks.hook.maxSeconds, 8);

    // Vertical 9:16 burns subtitles in by default, unless film/profile disables it
    const dir3 = join(tmpDir('p4c-vert'), 'v');
    const f3 = await newFilm(dir3, { style: 'kinetic-type', preset: '9:16' });
    assert.equal(f3.settings.subtitles.burnIn, true);
    const j3 = JSON.parse(readFileSync(join(dir3, 'film.json'), 'utf8'));
    j3.subtitles = { burnIn: false };
    writeFileSync(join(dir3, 'film.json'), `${JSON.stringify(j3, null, 2)}\n`);
    assert.equal(loadFilm(dir3).settings.subtitles.burnIn, false);
  } finally {
    if (prevHome === undefined) delete process.env.SCENEDESK_HOME;
    else process.env.SCENEDESK_HOME = prevHome;
  }
});

test('explainer hook warns over 8 s; profile limit fails over threshold', () => {
  const tl = { marks: [{ kind: 'hook', line: 'l01', phrase: 'late', start: 0.5, end: 9.5 }] };
  assert.equal(hookCheck({ settings: genreLayer('explainer'), timeline: tl }).status, 'warn');
  assert.equal(
    hookCheck({
      settings: { checks: { hook: { maxSeconds: 5 } } },
      profile: { json: { checks: { hook: { maxSeconds: 5 } } } },
      timeline: tl,
    }).status,
    'fail',
  );
});

test('reconstruction check requires a visible label for generated/staged art in documentaries', () => {
  const film = { settings: { genre: 'documentary' }, json: { genre: 'documentary' } };
  const targets = new Set(['recreated-street']);
  const frames = Array.from({ length: 48 }, (_, i) => ({
    t: i / 24,
    shot: 's01',
    assets: [{ name: 'recreated-street', x: 0, y: 0, w: 1920, h: 1080, z: 1 }],
  }));
  const unlabelled = reconstructionCheck(film, { fps: 24, textHz: 10, frames, texts: [{ t: 0.5, items: [{ role: 'title', text: 'London, 1854' }] }] }, { targets });
  assert.equal(unlabelled.status, 'fail');
  assert.match(unlabelled.summary, /recreated-street/);

  const labelledTexts = Array.from({ length: 21 }, (_, k) => ({
    t: k * 0.1,
    items: [{ role: 'label', text: 'Reconstruction' }],
  }));
  const labelled = reconstructionCheck(film, { fps: 24, textHz: 10, frames, texts: labelledTexts }, { targets });
  assert.equal(labelled.status, 'pass');

  // Non-factual cinema film is exempt
  assert.equal(reconstructionCheck({ settings: { genre: 'cinema' }, json: { genre: 'cinema' } }, { fps: 24, frames, texts: [] }, { targets }).status, 'pass');
});

test('every generated or staged source counts as a reconstruction; found and imported pictures do not', () => {
  assert.equal(isReconstructionEntry({ provider: 'import', role: 'found', licence: 'CC0 1.0' }), false);
  assert.equal(isReconstructionEntry({ provider: 'import', role: 'staged' }), true); // art import --role staged
  assert.equal(isReconstructionEntry({ provider: 'gpt-imagegen', model: 'gpt-imagegen' }), true); // art fulfill --via
  assert.equal(isReconstructionEntry({ provider: 'google' }), true);
  assert.equal(isReconstructionEntry({ name: 'street', licence: 'generated', via: 'veo' }), true); // media fulfill
  assert.equal(isReconstructionEntry({ name: 'pier', licence: 'CC-BY-4.0', source: 'an archive' }), false); // media import
});

test('an Illustration label satisfies the reconstruction check, as docs/genres.md says', () => {
  const film = { settings: { genre: 'documentary' }, json: { genre: 'documentary' } };
  const frames = Array.from({ length: 24 }, (_, i) => ({ t: i / 24, shot: 's01', assets: [{ name: 'map', z: null }] }));
  const texts = Array.from({ length: 11 }, (_, k) => ({ t: k * 0.1, items: [{ role: 'label', text: 'Illustration' }] }));
  assert.equal(reconstructionCheck(film, { fps: 24, textHz: 10, frames, texts }, { targets: new Set(['map']) }).status, 'pass');
});

test('a picture drawn raw through kit.image is logged as on screen, without a box', () => {
  const painter = { image: (name) => (name === 'p' ? { width: 10, height: 10 } : null), target: () => ({}), haze: () => ({}), tokens: {} };
  const kit = createKit(painter, { size: { w: 1920, h: 1080 } });
  const before = globalThis.__scenedesk;
  globalThis.__scenedesk = { ...(before ?? {}), assetLog: [] };
  try {
    assert.ok(kit.image('p'));
    assert.equal(kit.image('missing'), null);
    assert.deepEqual(globalThis.__scenedesk.assetLog.map((a) => [a.name, a.box]), [['p', null]]);
  } finally {
    globalThis.__scenedesk = before;
  }
});

test('eye-trace check warns on large hard-cut subject jump unless cut means contrast', () => {
  const shots = [
    { id: 's01', start: 0, end: 2, transition: null },
    { id: 's02', start: 2, end: 4, transition: null },
  ];
  const frames = [
    { t: 1.9, shot: 's01', assets: [{ name: 'a', x: 80, y: 400, w: 200, h: 200 }] },
    { t: 2.05, shot: 's02', assets: [{ name: 'b', x: 1620, y: 400, w: 200, h: 200 }] },
  ];
  const jump = eyeTraceCheck({}, { size: { w: 1920, h: 1080 }, shots, frames, texts: [] });
  assert.equal(jump.status, 'warn');
  assert.match(jump.summary, /s01 → s02/);

  const contrastCut = eyeTraceCheck({}, {
    size: { w: 1920, h: 1080 },
    shots: [shots[0], { ...shots[1], cut: { means: 'contrast', why: 'the calm, then the storm' } }],
    frames,
    texts: [],
  });
  assert.equal(contrastCut.status, 'pass');
});

test('eye-trace looks only at what is seen: a word still below the frame or not yet faded in is not the subject', () => {
  const shots = [
    { id: 's01', start: 0, end: 2, transition: null },
    { id: 's02', start: 2, end: 4, transition: null },
  ];
  const frames = [{ t: 1.9, shot: 's01', assets: [] }, { t: 2.05, shot: 's02', assets: [] }];
  const box = (x, y, w, h) => ({ x, y, w, h });
  const before = { t: 1.9, items: [{ id: 'tag', role: 'label', alpha: 1, box: box(500, 450, 200, 60) }] };
  const map = { id: 'map', role: 'title', alpha: 1, box: box(560, 420, 220, 50) }; // seen, near where the eye is
  const check = (largest) => eyeTraceCheck({}, { size: { w: 1920, h: 1080 }, shots, frames, texts: [before, { t: 2.05, items: [largest, map] }], textHz: 10 });
  // each of these, taken for the subject, would be a jump of more than 55 % of the frame
  const below = { id: 'card', role: 'title', alpha: 1, box: box(1400, 1150, 400, 80) }; // a card still sliding up
  const unseen = { id: 'ghost', role: 'title', alpha: 0, box: box(1700, 40, 200, 300) }; // a word not yet faded in
  for (const largest of [below, unseen]) assert.equal(check(largest).status, 'pass', largest.id);
  // a word that is seen, far away, still counts
  assert.equal(check({ ...unseen, alpha: 1 }).status, 'warn');
});

test('subtitles join short Chinese clauses with a space while they fit the line limit', () => {
  const tl = {
    duration: 4,
    lines: [{ id: 'l01', text: '他的马跑了，邻居都来安慰他。', start: 0.5, end: 3.5 }],
  };
  const list = buildCues(tl, { lang: 'zh', preset: '16:9', fps: 24 });
  assert.equal(list.length, 1);
  assert.equal(list[0].text, '他的马跑了 邻居都来安慰他');
  assert.ok(list[0].t1 - list[0].t0 >= 1.0);
});

test('per-cue and per-genre music ducking attenuates accurately', async () => {
  const dir = join(tmpDir('p4c-duck'), 'm');
  mkdirSync(join(dir, 'music'), { recursive: true });
  const tone = new Float32Array(4 * SR);
  for (let i = 0; i < tone.length; i++) tone[i] = 0.2 * Math.sin((2 * Math.PI * 330 * i) / SR);
  writeWav(join(dir, 'music', 'pad.wav'), [tone, tone]);
  const tl = { duration: 4, lines: [{ id: 'l01', start: 1, end: 2.5, audio: 'voice/l01.wav' }] };
  const cueBase = { id: 'c1', file: 'music/pad.wav', from: 0, to: 4, fadeIn: 0, fadeOut: 0, gainDb: 0 };

  const [noDuck] = await renderMusic({ dir, settings: { sound: { music: { duck: -12 } } } }, [{ ...cueBase, duck: 0 }], tl);
  const [sixDuck] = await renderMusic({ dir, settings: { sound: { music: { duck: -6 } } } }, [cueBase], tl);
  const diffNoDuck = db(rms(noDuck, 1.4 * SR, 2.1 * SR)) - db(rms(noDuck, 3.2 * SR, 3.8 * SR));
  const diffSixDuck = db(rms(sixDuck, 1.4 * SR, 2.1 * SR)) - db(rms(sixDuck, 3.2 * SR, 3.8 * SR));
  assert.ok(Math.abs(diffNoDuck) < 0.2, `duck: 0 should stay flat (${diffNoDuck})`);
  assert.ok(Math.abs(diffSixDuck - -6) < 0.3, `genre duck -6 dB should attenuate by 6 dB (${diffSixDuck})`);
});

test('camera focus key interpolates cleanly and focusBlur stays sharp on focus plane', () => {
  const tl = { duration: 4, lines: [] };
  const keys = [
    { at: 0, x: 0, y: 0, push: 0, focus: 1, why: 'start on foreground' },
    { at: 2, x: 0, y: 0, push: 0, focus: 2, ease: 'linear', why: 'rack to background' },
  ];
  const mid = cameraAt(keys, 1, tl, 's01');
  assert.ok(Math.abs(mid.focus - 1.5) < 1e-6);
  assert.equal(focusBlur(1.5, mid), 0);
  assert.ok(focusBlur(2.5, mid) > 2);
  assert.equal(focusBlur(2.5, { x: 0, y: 0, push: 0 }), 0);
});

test('sideBySide stacks vertically in 9:16 portrait frames', () => {
  const strokes = [];
  const kit = {
    safe: { x: 65, y: 230, w: 864, h: 1267 },
    stroke: (pts) => strokes.push(pts),
    text: () => {},
  };
  const boxes = sideBySide(kit, { kit }, { left: { title: 'Before' }, right: { title: 'After' }, p: 1 });
  assert.equal(boxes.left.w, kit.safe.w);
  assert.equal(boxes.right.w, kit.safe.w);
  assert.ok(boxes.right.y > boxes.left.y + boxes.left.h, 'right half stacks below left half in 9:16');
  assert.ok(Math.abs(strokes[0][0][1] - strokes[0][2][1]) < 10, 'divider is horizontal in 9:16');
});

test('storyboard --contact generates contact-sheet.png covering even steps and cut edges', async () => {
  const samples = contactTimes(6, [{ id: 's01', start: 0, end: 3 }, { id: 's02', start: 3, end: 6 }], 2);
  assert.ok(samples.some((s) => s.tag === 'cut-' && Math.abs(s.t - 2.95) < 0.01));
  assert.ok(samples.some((s) => s.tag === 'cut+' && Math.abs(s.t - 3.05) < 0.01));

  const dir = join(tmpDir('p4c-contact'), 'film');
  await newFilm(dir, { style: 'kinetic-type' });
  writeFileSync(join(dir, 'timeline.json'), `${JSON.stringify({ duration: 4, lines: [] }, null, 2)}\n`);
  const res = await makeStoryboard(loadFilm(dir), { contact: 2, raster: 'software' });
  assert.ok(res.contactFile && existsSync(res.contactFile));
  assert.ok(res.contactFrames >= 2);
  assert.match(readFileSync(res.file, 'utf8'), /!\[Contact sheet\]\(contact-sheet\.png\)/);
});

test('all eight musical sound worlds compose finite, distinct, deterministic audio', () => {
  const tl = { duration: 4, bpm: 120, beatsPerBar: 4, beats: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5], lines: [], chapters: [] };
  const sigs = new Set();
  for (const world of Object.keys(WORLDS)) {
    const a = compose(tl, { mood: 'bright', world, seed: 7 });
    const b = compose(tl, { mood: 'bright', world, seed: 7 });
    assert.equal(a.world, world);
    assert.equal(a.left.length, 4 * SR);
    assert.deepEqual(a.left, b.left, `${world} must be deterministic`);
    assert.ok(rms(a.left, 0, a.left.length) > 0.01, `${world} must be audible`);
    sigs.add(Math.round(rms(a.left, 0, 2 * SR) * 1e6));
  }
  assert.ok(sigs.size >= 6, 'distinct sound worlds produce distinct sonic signatures');
});

test('bundled CC0 acoustic samples and cinema FX pack decode cleanly and resolve via pack:<id>', async () => {
  const manifest = bundledSamples();
  assert.ok(manifest && manifest.licence === 'CC0-1.0');
  assert.ok(Object.keys(manifest.samples).length >= 15);
  const hitA = sampleHit('bassdrum-1', { velocity: 0.9, maxSeconds: 0.5 });
  const hitB = sampleHit('bassdrum-1', { velocity: 0.9, maxSeconds: 0.5 });
  assert.ok(hitA && hitA[0].length > 1000);
  assert.deepEqual(hitA[0], hitB[0]);
  assert.ok(rms(hitA[0], 0, hitA[0].length) > 0.01);
  const note = sampleNote('cello', 38, 0.8, 0.7);
  assert.ok(note && rms(note[0], 0, note[0].length) > 0.005);
  const chord = sampleChord('piano', [62, 69, 74], 0.8, 0.6);
  assert.ok(chord && rms(chord[0], 0, chord[0].length) > 0.005);

  const fxManifest = bundledFx();
  assert.ok(fxManifest && fxManifest.licence === 'CC0-1.0');
  assert.ok(fxManifest.sounds.length >= 10);
  const riser = sampleFx('cine-riser-4s', { velocity: 0.8 });
  assert.ok(riser && riser[0].length > 3 * SR && rms(riser[0], 0, riser[0].length) > 0.01);
  const subDrop = sampleFx('cine-sub-drop', { velocity: 0.8 });
  assert.ok(subDrop && rms(subDrop[0], 0, subDrop[0].length) > 0.01);
  const subWhoosh = await resolveSound('pack:cine-sub-whoosh');
  assert.equal(subWhoosh.layer, 'transition');
  assert.ok(rms(subWhoosh.takes[0].pcm) > 0.01);
  const stepChime = await resolveSound('pack:cine-step-chime');
  assert.equal(stepChime.layer, 'accent');
  assert.ok(rms(stepChime.takes[0].pcm) > 0.01);

  const whoosh = await resolveSound('pack:cine-whoosh-deep');
  assert.equal(whoosh.layer, 'transition');
  assert.equal(whoosh.loop, false);
  assert.ok(whoosh.takes.length === 1 && rms(whoosh.takes[0].pcm) > 0.01);
  const wind = await resolveSound('pack:cine-wind-dawn');
  assert.equal(wind.layer, 'bed');
  assert.equal(wind.loop, true);
  assert.ok(rms(wind.takes[0].pcm) > 0.01);

  // Guard against +12 dB room-tone gain boosting normalized pack:/user: beds into roaring background noise
  const synthBed = planBeds({ settings: { sound: { bed: 'synth:room' } }, style: { json: {} } }, []);
  assert.equal(synthBed[0].gainDb, 12);
  const packBed = planBeds({ settings: { sound: { bed: 'pack:cine-wind-dawn' } }, style: { json: {} } }, []);
  assert.ok(packBed[0].gainDb <= -18, `normalized pack bed must sit quietly under music, got ${packBed[0].gainDb} dB`);
});

test('camera rotate/shake transform cleanly and role=flash permits 0.35 s kinetic stomp words', () => {
  const tl = { duration: 4, lines: [] };
  const tilted = cameraAt([{ at: 0, x: 0, y: 0, push: 0.05, rotate: -0.1, shake: { amp: 6, freq: 0.5 }, why: 'noir tilt' }], 1, tl, 's01');
  assert.ok(Math.abs(tilted.rotate) > 0.08);
  const m = layerTransform(1, tilted, { w: 1920, h: 1080 });
  assert.ok(Math.abs(m[1]) > 0.05 && Math.abs(m[2] + m[1]) < 1e-6, 'rotation skews b and -c symmetrically');

  const facts = {
    textHz: 10,
    texts: [0, 0.1, 0.2, 0.3].map((t) => ({ t, items: [{ id: 'f1', text: 'BLINK.', role: 'flash', size: 180, box: { x: 400, y: 400, w: 600, h: 180 }, progress: 1 }] })),
  };
  assert.equal(readingCheck({ settings: {} }, facts).status, 'pass');
});
