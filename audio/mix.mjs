// The mix (§6.14): four stems, each in film time, summed to the premaster.
//   mix/voice.wav   the narration, each line at its timeline start, levelled line by line
//   mix/beds.wav    room tone and weather, ducked 6 dB under lines
//   mix/foley.wav   the sounds of what is drawn, from the film's events
//   mix/music.wav   the music cues, ducked 12 dB under lines
// `animatic` makes mix/preview.wav from voice, beds and music for the animatic gate; otherwise the sum is
// mix/premaster.wav (48 kHz, float, stereo), which `master` brings to the delivery loudness.
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { withFilmPage } from '../engine/render/open.mjs';
import { resolveAnchor } from '../engine/runtime/anchors.js';
import { readMediaManifest, readSyncPlan } from '../lib/media.mjs';
import { readWav, writeWav } from '../lib/wav.mjs';
import { writeVoiceStem } from './timeline.mjs';
import { readBeds, renderBeds } from './beds.mjs';
import { SR, biquad, filter } from './dsp.mjs';
import { placeFoley, renderFoley } from './foley.mjs';
import { readMusicCues, renderMusic } from './music.mjs';
import { resolveSound } from './sounds.mjs';

/** Where the narration sits before mastering: its loudness while speaking, in dBFS RMS. */
export const VOICE_LEVEL = -20;

/** The film's events and shots, read from its page; nothing when the film has no page yet. */
export async function pageFacts(film) {
  if (!existsSync(join(film.dir, 'film.js'))) return { events: [], shots: [], note: 'the film has no film.js yet, so there is no foley' };
  try {
    return await withFilmPage(film.dir, (page) => page.evaluate(() => ({ events: window.film.events(), shots: window.film.shots })));
  } catch (err) {
    return { events: [], shots: [], note: `the film page did not load (${err.message}); mixed without foley` };
  }
}

/** The loudness of speech in a stretch of samples: the RMS of its 50 ms windows above −45 dBFS. */
export function speechLevel(x, from = 0, to = x.length) {
  const w = Math.round(0.05 * SR);
  let power = 0;
  let count = 0;
  for (let a = from; a + w <= to; a += w) {
    let s = 0;
    for (let i = a; i < a + w; i++) s += x[i] * x[i];
    s /= w;
    if (s > 10 ** (-45 / 10)) {
      power += s;
      count++;
    }
  }
  return count ? 10 * Math.log10(power / count) : -Infinity;
}

/**
 * Level each line to VOICE_LEVEL (within −12 … +15 dB, and never past −1 dBFS), in place; then take out the
 * rumble below 70 Hz.
 * @returns {Float32Array} the levelled voice
 */
export function levelVoice(voice, timeline) {
  for (const line of timeline.lines ?? []) {
    if (!line.audio) continue;
    const a = Math.max(0, Math.round(line.start * SR));
    const b = Math.min(voice.length, Math.round(line.end * SR));
    const level = speechLevel(voice, a, b);
    if (!Number.isFinite(level)) continue;
    let gain = Math.min(15, Math.max(-12, VOICE_LEVEL - level));
    let p = 0;
    for (let i = a; i < b; i++) p = Math.max(p, Math.abs(voice[i]));
    if (p > 0) gain = Math.min(gain, -1 - 20 * Math.log10(p));
    const g = 10 ** (gain / 20);
    for (let i = a; i < b; i++) voice[i] *= g;
  }
  return filter(voice, biquad('highpass', 70, 0.7));
}

/** Render native clip sync audio scheduled in `media/sync.json` into a stereo Float32Array stem + duck windows. */
export function renderSyncStem(film, timeline) {
  const n = Math.round(timeline.duration * SR);
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  const windows = [];
  const plan = readSyncPlan(film.dir);
  if (plan.length === 0) return { stem: [L, R], windows, count: 0 };
  const manifest = readMediaManifest(film.dir);
  const fade = Math.round(0.015 * SR);
  for (const item of plan) {
    const entry = manifest.clips?.[item.clip];
    if (!entry?.audio) continue;
    const wavPath = join(film.dir, entry.audio);
    if (!existsSync(wavPath)) continue;
    const wav = readWav(wavPath);
    const srcL = wav.channels[0];
    const srcR = wav.channels[1] ?? wav.channels[0];
    const at = resolveAnchor(item.at ?? 0, timeline);
    const inSec = Math.max(0, Number(item.in ?? 0));
    const maxDur = Math.max(0, srcL.length / SR - inSec);
    const dur = Math.min(item.dur !== undefined ? Number(item.dur) : maxDur, maxDur);
    if (dur <= 0) continue;
    const dst0 = Math.max(0, Math.round(at * SR));
    const src0 = Math.round(inSec * SR);
    const len = Math.min(Math.round(dur * SR), n - dst0, srcL.length - src0);
    if (len <= 0) continue;
    const gain = 10 ** (Number(item.gainDb ?? 0) / 20);
    for (let i = 0; i < len; i++) {
      let env = 1;
      if (i < fade) env = i / fade;
      else if (i > len - fade) env = (len - i) / fade;
      L[dst0 + i] += srcL[src0 + i] * gain * env;
      R[dst0 + i] += srcR[src0 + i] * gain * env;
    }
    windows.push({ start: at, end: at + len / SR, audio: entry.audio });
  }
  return { stem: [L, R], windows, count: windows.length };
}

/**
 * @param {object} film from loadFilm()
 * @param {{ animatic?: boolean, facts?: { events: object[], shots: object[] } }} [options] facts: the page's
 *   events and shots, when the caller already has them
 */
export async function mix(film, { animatic = false, facts } = {}) {
  const timeline = film.timeline;
  if (!timeline) throw new Error('the film has no timeline yet: run `scenedesk timeline`');
  const n = Math.round(timeline.duration * SR);
  await mkdir(join(film.dir, 'mix'), { recursive: true });
  await mkdir(join(film.dir, 'sound'), { recursive: true });

  let voice = new Float32Array(n);
  if ((timeline.lines ?? []).some((l) => l.audio)) {
    const raw = readWav(await writeVoiceStem(film, timeline)).channels[0];
    voice = levelVoice(raw.length === n ? raw : Float32Array.from({ length: n }, (_, i) => raw[i] ?? 0), timeline);
  }

  const { events, shots, note } = facts ?? (await pageFacts(film));
  const sound = film.settings.sound ?? {};
  const cues = sound.cues ?? {};
  const beds = readBeds(film, shots);
  const names = new Set(beds.map((b) => b.sound));
  if (!animatic) for (const e of events) if (cues[e.type]) names.add(cues[e.type].sound);
  const resolved = new Map();
  for (const name of names) resolved.set(name, await resolveSound(name));
  const takesOf = (s) => resolved.get(s).takes;

  const placed = animatic ? [] : placeFoley(events, cues, { fps: film.json.fps ?? 24, seed: film.json.seed ?? 0, takes: takesOf, layerOf: (s) => resolved.get(s).layer, stings: sound.stings });
  const foley = renderFoley(placed, timeline.duration, takesOf);
  const sync = renderSyncStem(film, timeline);
  const duckTimeline = sync.count > 0 ? { ...timeline, lines: [...(timeline.lines ?? []), ...sync.windows] } : timeline;
  const bedStem = renderBeds(beds, duckTimeline, (s) => resolved.get(s));
  const musicCues = readMusicCues(film);
  const music = await renderMusic(film, musicCues, duckTimeline);

  writeWav(join(film.dir, 'mix', 'voice.wav'), [voice]);
  writeWav(join(film.dir, 'mix', 'beds.wav'), bedStem);
  writeWav(join(film.dir, 'mix', 'foley.wav'), foley);
  writeWav(join(film.dir, 'mix', 'music.wav'), music);
  if (sync.count > 0) writeWav(join(film.dir, 'mix', 'sync.wav'), sync.stem);
  await writeFile(join(film.dir, 'sound', 'foley.json'), `${JSON.stringify(placed, null, 2)}\n`);
  await writeFile(join(film.dir, 'sound', 'beds.plan.json'), `${JSON.stringify(beds, null, 2)}\n`);

  const L = new Float32Array(n);
  const R = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    L[i] = voice[i] + bedStem[0][i] + music[0][i] + foley[0][i] + sync.stem[0][i];
    R[i] = voice[i] + bedStem[1][i] + music[1][i] + foley[1][i] + sync.stem[1][i];
  }
  const out = join(film.dir, 'mix', animatic ? 'preview.wav' : 'premaster.wav');
  writeWav(out, [L, R]);
  return {
    out,
    stems: ['voice', 'beds', 'foley', 'music'].map((s) => join(film.dir, 'mix', `${s}.wav`)),
    foley: placed.length,
    beds: beds.length,
    music: musicCues.length,
    note: note ?? null,
  };
}
