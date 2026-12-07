// Sounds arranged from instrument samples (§6.15): a pattern of hits with velocities and timing, pitch,
// layering and fades. The same spec, samples and seed give the same samples out. With the sound pack's real
// instrument samples (CC0 libraries) it makes war drums, rolls, horn calls and stings; with sounds made in
// code (synthSound) it works the same way.
//
//   arrange({ bpm, beats, hits: [{ at, sample, velocity?, pitch?, pan?, every?, until?, humanize? }], fadeOut?, tail? },
//           { <sample>: Float32Array }, seed) → [left, right]
//   at: in beats; every/until repeat a hit; pitch in semitones (resampled); humanize: seconds of keyed jitter.
import { randSeeded } from '../engine/runtime/random.js';
import { SR } from './dsp.mjs';
import { resample } from './foley.mjs';

export function arrange(spec, samples, seed = 1) {
  const beat = 60 / spec.bpm;
  const seconds = spec.beats * beat + (spec.tail ?? 1.5);
  const n = Math.round(seconds * SR);
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  const hits = [];
  for (const h of spec.hits) {
    if (!samples[h.sample]) throw new Error(`arrange: no sample called '${h.sample}'`);
    if (h.every) for (let at = h.at; at < (h.until ?? spec.beats); at += h.every) hits.push({ ...h, at });
    else hits.push(h);
  }
  hits.forEach((h, i) => {
    const jitter = (randSeeded(seed, 'arrange', i, 'time') * 2 - 1) * (h.humanize ?? 0.008);
    const vel = (h.velocity ?? 1) * (1 + (randSeeded(seed, 'arrange', i, 'vel') * 2 - 1) * 0.08);
    const rate = 2 ** ((h.pitch ?? 0) / 12);
    const pcm = resample(samples[h.sample], rate);
    const a = ((h.pan ?? 0) + 1) * (Math.PI / 4);
    const gl = vel * Math.cos(a);
    const gr = vel * Math.sin(a);
    const at = Math.max(0, Math.round((h.at * beat + jitter) * SR));
    for (let k = 0; k < pcm.length && at + k < n; k++) {
      L[at + k] += pcm[k] * gl;
      R[at + k] += pcm[k] * gr;
    }
  });
  const fade = Math.round((spec.fadeOut ?? 0.5) * SR);
  for (let k = 0; k < fade && k < n; k++) {
    const g = k / fade;
    L[n - 1 - k] *= g;
    R[n - 1 - k] *= g;
  }
  let p = 0;
  for (let k = 0; k < n; k++) p = Math.max(p, Math.abs(L[k]), Math.abs(R[k]));
  if (p > 0) {
    const g = 10 ** (-6 / 20) / p;
    for (let k = 0; k < n; k++) {
      L[k] *= g;
      R[k] *= g;
    }
  }
  return [L, R];
}
