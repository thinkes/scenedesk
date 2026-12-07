// Foley: the sounds of what is drawn, placed from the film's events (§6.14). The style's sound.cues (and the
// profile's or film's, over them) map each event type to a sound, a gain, a little keyed variation and a
// minimum spacing. A short sound is placed so its loudest moment lands one frame after its event: never before
// what is seen, and never late enough to be heard as late. A sustained sound, whose loudest moment comes late
// (hooves, a drum roll, a swell), starts one frame after its event instead, so it is not heard seconds before
// what makes it; a cue's `align: 'peak' | 'onset'` chooses for it.
import { randSeeded } from '../engine/runtime/random.js';
import { SR } from './dsp.mjs';

/** A sound whose loudest moment comes later than this (seconds) is sustained: it is placed by its start. */
export const LATE_PEAK = 0.35;

/**
 * @param {{ t: number, type: string }[]} events film events, in film time
 * @param {object} cues type → { sound, gainDb, jitterDb, rateJitter, minSpacing, sync, layer, align }
 * @param {{ fps?: number, seed?: number, takes: (sound: string) => { peak: number }[], layerOf?: (sound: string) => string | undefined,
 *   stings?: { perFilm?: number, perMinute?: number } }} o layerOf: the sound's own layer (a pack sound's), used when the cue
 *   names none
 */
export function placeFoley(events, cues, { fps = 24, seed = 0, takes, layerOf, stings = {} } = {}) {
  const rand = (...keys) => randSeeded(seed, 'foley', ...keys);
  const sorted = [...events].sort((a, b) => a.t - b.t);
  const last = new Map();
  const out = [];
  let stingCount = 0;
  sorted.forEach((e, i) => {
    const cue = cues[e.type];
    if (!cue) return;
    const prev = last.get(e.type);
    if (prev !== undefined && e.t - prev < (cue.minSpacing ?? 0.3)) return;
    const layer = cue.layer ?? layerOf?.(cue.sound) ?? 'foley';
    if (layer === 'sting') {
      if (typeof stings.perFilm === 'number' && stingCount >= stings.perFilm) return;
      stingCount++;
    }
    last.set(e.type, e.t);
    const list = takes(cue.sound);
    const variant = Math.floor(rand(i, 'variant') * list.length) % list.length;
    const jitter = cue.jitterDb ?? 1.5;
    const gainDb = (cue.gainDb ?? -20) + (rand(i, 'gain') * 2 - 1) * jitter;
    const rate = 1 + (rand(i, 'rate') * 2 - 1) * (cue.rateJitter ?? 0.03);
    const sync = cue.sync ?? 1 / fps;
    const takePeak = list[variant].peak / rate;
    const takeOnset = (list[variant].onset ?? 0) / rate;
    const align = cue.align ?? (takePeak > LATE_PEAK ? 'onset' : 'peak');
    // the loudest moment (or, for a sustained sound, its start) lands one frame after the event
    const start = Math.max(0, e.t + sync - (align === 'onset' ? takeOnset : takePeak));
    out.push({ t: e.t, type: e.type, sound: cue.sound, variant, gainDb, rate, start, peak: start + takePeak, onset: start + takeOnset, align, layer, pan: (rand(i, 'pan') * 2 - 1) * 0.25 });
  });
  return out;
}

/** Resample by a rate with linear interpolation (a rate above 1 is shorter and higher). */
export function resample(x, rate) {
  if (Math.abs(rate - 1) < 1e-6) return x;
  const n = Math.floor(x.length / rate);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const p = i * rate;
    const k = Math.floor(p);
    const f = p - k;
    out[i] = (x[k] ?? 0) * (1 - f) + (x[k + 1] ?? 0) * f;
  }
  return out;
}

/** The foley stem, stereo. */
export function renderFoley(placed, duration, soundTakes) {
  const n = Math.round(duration * SR);
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  for (const p of placed) {
    const pcm = resample(soundTakes(p.sound)[p.variant].pcm, p.rate);
    const g = 10 ** (p.gainDb / 20);
    const a = ((p.pan + 1) * Math.PI) / 4;
    const gl = g * Math.cos(a);
    const gr = g * Math.sin(a);
    const at = Math.round(p.start * SR);
    for (let i = 0; i < pcm.length && at + i < n; i++) {
      if (at + i < 0) continue;
      L[at + i] += pcm[i] * gl;
      R[at + i] += pcm[i] * gr;
    }
  }
  return [L, R];
}
