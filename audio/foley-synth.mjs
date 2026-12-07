// Sounds made in code, all our own: the paper world's foley, beds, transition air, and a few special sounds.
// Every one is a function of its kind, a seed (the variant) and its options, so the same call gives the same
// samples. They are fallbacks for the sound pack and fully usable on their own.
//
//   paper brush seal ink tap     foley for the ink-wash kit's events (tap: a soft dab, for counted marks)
//   room wind rain               loops that join without a click (8 s, 12 s, 12 s)
//   air                          a soft swell for transitions
//   heartbeat { bpm, seconds, to? }   bubble { size }   tick { bpm, seconds }   static { seconds }
//   thunder                      the rumble after a lightning flash
//   gong bell drum               temple and court: a struck gong, a small bell, a frame drum (pitch: semitones)
//   coin abacus                  money and counting
//   bird hooves                  a bird's call; a horse's hooves { gait: 'walk' | 'trot' | 'gallop', seconds }
//   beep boing                   a machine's pip { hz }; a comic spring (never in ink-wash)
import { rngSeeded } from '../engine/runtime/random.js';
import {
  SR, biquad, brownNoise, decay, envelope, filter, loopify, multiply, noise, normalizePeak, normalizeRms, pinkNoise, svf,
} from './dsp.mjs';

export const SYNTH_KINDS = ['paper', 'brush', 'seal', 'ink', 'tap', 'room', 'wind', 'rain', 'air', 'heartbeat', 'bubble', 'tick', 'static', 'thunder',
  'gong', 'bell', 'drum', 'coin', 'abacus', 'bird', 'hooves', 'beep', 'boing'];
export const LOOPS = new Set(['room', 'wind', 'rain', 'static']);

const len = (s) => Math.round(s * SR);

function paper(seed) {
  const r = rngSeeded(seed, 'paper');
  const dur = 0.32 + 0.16 * r.next();
  const n = len(dur);
  let x = filter(noise(n, seed, 'paper'), biquad('bandpass', 2200 + 1400 * r.next(), 0.8));
  x = filter(x, biquad('highpass', 700));
  // a rustle: many small crackles under a smooth swell
  const crackle = noise(n, seed, 'paper-crackle');
  const env = envelope(n, [[0, 0], [0.03, 1], [dur * 0.5, 0.7], [dur, 0]]);
  for (let i = 0; i < n; i++) {
    const c = Math.abs(crackle[i]) > 0.985 ? 2.5 : 1;
    x[i] *= env[i] * c * (0.6 + 0.4 * Math.sin((i / SR) * (40 + 30 * r.next())));
  }
  return normalizePeak(x, -6);
}

function brush(seed) {
  const r = rngSeeded(seed, 'brush');
  const dur = 0.25 + 0.35 * r.next();
  const n = len(dur);
  const from = 700 + 500 * r.next();
  const to = 1800 + 1400 * r.next();
  let x = svf(pinkNoise(n, seed, 'brush'), 'band', (i) => from + (to - from) * (i / n), 1.2);
  x = filter(x, biquad('highpass', 300));
  multiply(x, envelope(n, [[0, 0], [dur * 0.25, 1], [dur * 0.7, 0.75], [dur, 0]]));
  return normalizePeak(x, -6);
}

function seal(seed) {
  const r = rngSeeded(seed, 'seal');
  const n = len(0.45);
  const f = 80 + 40 * r.next();
  const thump = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    thump[i] = Math.sin(2 * Math.PI * f * t * (1 - 0.25 * Math.min(1, t / 0.08))) * Math.exp(-t / 0.07);
  }
  const click = filter(noise(len(0.006), seed, 'seal-click'), biquad('highpass', 2500));
  const rustle = paper(seed + 101);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = thump[i] * 0.9;
  for (let i = 0; i < click.length; i++) out[i] += click[i] * (1 - i / click.length) * 0.5;
  for (let i = 0; i < rustle.length && i + len(0.04) < n; i++) out[i + len(0.04)] += rustle[i] * 0.18;
  return normalizePeak(out, -6);
}

function ink(seed) {
  const r = rngSeeded(seed, 'ink');
  const n = len(0.5);
  let x = filter(noise(n, seed, 'ink'), biquad('lowpass', 1600));
  multiply(x, decay(n, 0.05, 0.004));
  const f = 900 + 500 * r.next();
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    x[i] += 0.35 * Math.sin(2 * Math.PI * f * t * (1 + 0.6 * Math.min(1, t / 0.05))) * Math.exp(-t / 0.09) * Math.min(1, t / 0.003);
  }
  x = filter(x, biquad('highpass', 120));
  return normalizePeak(x, -6);
}

function tap(seed) {
  const r = rngSeeded(seed, 'tap');
  const n = len(0.12);
  let x = filter(noise(n, seed, 'tap'), biquad('bandpass', 700 + 500 * r.next(), 1.4));
  multiply(x, decay(n, 0.012, 0.001));
  const f = 170 + 60 * r.next();
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    x[i] += 0.6 * Math.sin(2 * Math.PI * f * t) * Math.exp(-t / 0.02) * Math.min(1, t / 0.0015);
  }
  return normalizePeak(filter(x, biquad('highpass', 90)), -6);
}

function room(seed) {
  const n = len(8.5);
  let x = pinkNoise(n, seed, 'room');
  x = filter(filter(x, biquad('lowpass', 3500)), biquad('highpass', 60));
  x = filter(x, biquad('peaking', 120, 0.8, 4));
  return normalizeRms(loopify(x, 0.5), -60);
}

function wind(seed) {
  const n = len(12.6);
  const r = rngSeeded(seed, 'wind');
  const gust = (i) => {
    const t = i / SR;
    return 0.5 + 0.3 * Math.sin(t * 0.7) + 0.2 * Math.sin(t * 1.9 + 1.3);
  };
  const phase = r.next() * 6.28;
  let x = svf(pinkNoise(n, seed, 'wind'), 'band', (i) => 380 + 520 * (0.5 + 0.5 * Math.sin((i / SR) * 0.55 + phase)) * gust(i), 1.6);
  x = filter(x, biquad('highpass', 90));
  for (let i = 0; i < n; i++) x[i] *= 0.45 + 0.55 * gust(i);
  return normalizeRms(loopify(x, 0.6), -26);
}

function rain(seed) {
  const n = len(12.6);
  const r = rngSeeded(seed, 'rain');
  let x = filter(filter(noise(n, seed, 'rain'), biquad('highpass', 900)), biquad('lowpass', 9000));
  for (let i = 0; i < n; i++) x[i] *= 0.35;
  // droplets: short resonant ticks
  const drops = Math.round(12.6 * 60);
  for (let k = 0; k < drops; k++) {
    const at = Math.floor(r.next() * (n - 2000));
    const f = 2000 + 4000 * r.next();
    const a = 0.2 + 0.6 * r.next();
    for (let i = 0; i < 900; i++) x[at + i] += a * Math.sin((2 * Math.PI * f * i) / SR) * Math.exp(-i / 120);
  }
  return normalizeRms(loopify(x, 0.6), -26);
}

function air(seed) {
  const r = rngSeeded(seed, 'air');
  const dur = 0.4 + 0.5 * r.next();
  const n = len(dur);
  let x = svf(pinkNoise(n, seed, 'air'), 'band', (i) => 500 + 1300 * Math.sin((Math.PI * i) / n), 0.9);
  const env = new Float32Array(n);
  for (let i = 0; i < n; i++) env[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n);
  multiply(x, env);
  x = filter(x, biquad('highpass', 150));
  return normalizePeak(x, -6);
}

function heartbeat(seed, { bpm = 60, seconds = 4, to } = {}) {
  const n = len(seconds);
  const out = new Float32Array(n);
  let t = 0.1;
  const thump = (at, f, a) => {
    const s = Math.round(at * SR);
    for (let i = 0; i < len(0.18) && s + i < n; i++) {
      const tt = i / SR;
      out[s + i] += a * Math.sin(2 * Math.PI * f * tt * (1 - 0.3 * Math.min(1, tt / 0.1))) * Math.exp(-tt / 0.045) * Math.min(1, tt / 0.004);
    }
  };
  while (t < seconds - 0.2) {
    const rate = to === undefined ? bpm : bpm + (to - bpm) * (t / seconds);
    if (rate <= 0) break;
    thump(t, 55, 1);
    thump(t + 0.16, 48, 0.7);
    t += 60 / rate;
  }
  return normalizePeak(filter(out, biquad('lowpass', 180)), -6);
}

function bubble(seed, { size = 1, count = 1 } = {}) {
  const r = rngSeeded(seed, 'bubble');
  const n = len(0.12 * size + 0.25 * count);
  const out = new Float32Array(n);
  for (let k = 0; k < count; k++) {
    const at = Math.round(r.next() * (n - len(0.12 * size)) * (count > 1 ? 1 : 0));
    const f0 = (900 + 600 * r.next()) / size;
    let ph = 0;
    for (let i = 0; i < len(0.12 * size) && at + i < n; i++) {
      const t = i / SR;
      ph += (2 * Math.PI * f0 * (1 + 1.4 * t / (0.12 * size))) / SR;
      out[at + i] += Math.sin(ph) * Math.exp(-t / (0.03 * size)) * Math.min(1, t / 0.002);
    }
  }
  return normalizePeak(out, -6);
}

function tick(seed, { bpm = 60, seconds = 4 } = {}) {
  const n = len(seconds);
  const out = new Float32Array(n);
  let k = 0;
  for (let t = 0.05; t < seconds - 0.05; t += 60 / bpm, k++) {
    const s = Math.round(t * SR);
    const f = k % 2 ? 2200 : 3100;
    for (let i = 0; i < 700 && s + i < n; i++) out[s + i] += Math.sin((2 * Math.PI * f * i) / SR) * Math.exp(-i / 90);
  }
  return normalizePeak(filter(out, biquad('highpass', 800)), -6);
}

function radioStatic(seed, { seconds = 8 } = {}) {
  const n = len(seconds + 0.6);
  const r = rngSeeded(seed, 'static');
  let x = filter(filter(noise(n, seed, 'static'), biquad('bandpass', 3000, 0.5)), biquad('highpass', 400));
  for (let i = 0; i < n; i++) x[i] *= 0.4;
  for (let k = 0; k < seconds * 25; k++) {
    const at = Math.floor(r.next() * (n - 200));
    const a = 0.3 + r.next();
    for (let i = 0; i < 60; i++) x[at + i] += a * (r.next() * 2 - 1) * (1 - i / 60);
  }
  return normalizeRms(loopify(x, 0.5), -28);
}

function thunder(seed) {
  const r = rngSeeded(seed, 'thunder');
  const n = len(4.5);
  let x = filter(brownNoise(n, seed, 'thunder'), biquad('lowpass', 220 + 120 * r.next()));
  const env = envelope(n, [[0, 0], [0.05, 0.7], [0.25, 1], [1.1, 0.75], [2.4, 0.4], [4.5, 0]]);
  const roll = new Float32Array(n);
  for (let i = 0; i < n; i++) roll[i] = 0.7 + 0.3 * Math.sin((i / SR) * (5 + 3 * r.next()));
  multiply(x, env);
  multiply(x, roll);
  const crack = filter(noise(len(0.25), seed, 'crack'), biquad('highpass', 1200));
  for (let i = 0; i < crack.length; i++) x[i + len(0.04)] += crack[i] * 0.4 * Math.exp(-i / (0.06 * SR));
  return normalizePeak(filter(x, biquad('highpass', 28)), -3);
}

// struck metal: inharmonic partials, each with its own decay, a little beating between close pairs
function struck(seed, f0, partials, seconds, attackNoise) {
  const r = rngSeeded(seed, 'struck', f0);
  const n = len(seconds);
  const out = new Float32Array(n);
  for (const [ratio, amp, tau] of partials) {
    const f = f0 * ratio * (1 + (r.next() - 0.5) * 0.004);
    const beat = 0.3 + r.next();
    const ph = r.next() * 6.28;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      out[i] += amp * Math.sin(2 * Math.PI * f * t + ph) * Math.exp(-t / tau) * (1 + 0.15 * Math.sin(2 * Math.PI * beat * t));
    }
  }
  const hit = filter(noise(len(0.03), seed, 'strike'), biquad('bandpass', Math.min(8000, f0 * 6), 0.8));
  for (let i = 0; i < hit.length; i++) out[i] += hit[i] * attackNoise * (1 - i / hit.length);
  for (let i = 0; i < Math.min(n, 48); i++) out[i] *= i / 48;
  return out;
}

function gong(seed, { pitch = 0 } = {}) {
  const f0 = 92 * 2 ** (pitch / 12) * (1 + 0.04 * (rngSeeded(seed, 'gong').next() - 0.5));
  const x = struck(seed, f0, [[1, 1, 3.2], [1.52, 0.7, 2.6], [2.03, 0.55, 2.1], [2.74, 0.4, 1.6], [3.41, 0.3, 1.2], [4.32, 0.22, 0.9], [5.6, 0.15, 0.6]], 6, 0.6);
  // the shimmer that blooms a moment after the strike
  const n = x.length;
  const shimmer = filter(noise(n, seed, 'gong-shimmer'), biquad('bandpass', 2400, 2));
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    x[i] += shimmer[i] * 0.06 * Math.min(1, t / 0.4) * Math.exp(-t / 1.8);
  }
  return normalizePeak(x, -6);
}

function bell(seed, { pitch = 0 } = {}) {
  const f0 = 880 * 2 ** (pitch / 12);
  return normalizePeak(struck(seed, f0, [[1, 1, 2.2], [2.76, 0.5, 1.1], [5.4, 0.25, 0.5], [8.93, 0.12, 0.25]], 3, 0.15), -6);
}

function drum(seed, { pitch = 0 } = {}) {
  const r = rngSeeded(seed, 'drum');
  const n = len(1.2);
  const f = 70 * 2 ** (pitch / 12) * (1 + 0.05 * (r.next() - 0.5));
  const skin = filter(noise(n, seed, 'skin'), biquad('lowpass', 1100));
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    out[i] = Math.sin(2 * Math.PI * f * t * (1 - 0.3 * Math.min(1, t / 0.15))) * Math.exp(-t / 0.28) * Math.min(1, t / 0.002) + skin[i] * 0.35 * Math.exp(-t / 0.05);
  }
  return normalizePeak(filter(out, biquad('highpass', 35)), -6);
}

function coin(seed) {
  const r = rngSeeded(seed, 'coin');
  const n = len(0.9);
  const out = new Float32Array(n);
  // one or two small bounces after the first touch
  const touches = [0, 0.11 + 0.05 * r.next(), 0.19 + 0.06 * r.next()];
  touches.forEach((at, k) => {
    const x = struck(seed + k, 2600 + 900 * r.next(), [[1, 1, 0.25], [1.83, 0.6, 0.18], [2.71, 0.45, 0.12], [3.92, 0.3, 0.08]], 0.6, 0.4);
    const a = len(at);
    for (let i = 0; i < x.length && a + i < n; i++) out[a + i] += x[i] * (k === 0 ? 1 : 0.45 / k);
  });
  return normalizePeak(filter(out, biquad('highpass', 400)), -6);
}

function abacus(seed, { beads = 4 } = {}) {
  const r = rngSeeded(seed, 'abacus');
  const n = len(0.15 * beads + 0.3);
  const out = new Float32Array(n);
  for (let k = 0; k < beads; k++) {
    const at = len(0.05 + k * (0.11 + 0.05 * r.next()));
    const click = filter(noise(len(0.04), seed, 'bead', k), biquad('bandpass', 1800 + 800 * r.next(), 5));
    for (let i = 0; i < click.length && at + i < n; i++) out[at + i] += click[i] * Math.exp(-i / (0.006 * SR)) * 3;
  }
  return normalizePeak(out, -6);
}

function bird(seed) {
  const r = rngSeeded(seed, 'bird');
  const n = len(1.2);
  const out = new Float32Array(n);
  let t0 = 0.05;
  const notes = 2 + Math.floor(r.next() * 4);
  for (let k = 0; k < notes; k++) {
    const d = 0.06 + 0.1 * r.next();
    const f1 = 2600 + 2200 * r.next();
    const f2 = f1 * (0.6 + 0.9 * r.next());
    let ph = 0;
    const a = len(t0);
    for (let i = 0; i < len(d) && a + i < n; i++) {
      const u = i / len(d);
      const f = f1 + (f2 - f1) * u + 180 * Math.sin(2 * Math.PI * 38 * (i / SR));
      ph += (2 * Math.PI * f) / SR;
      out[a + i] += Math.sin(ph) * Math.sin(Math.PI * u) ** 2;
    }
    t0 += d + 0.03 + 0.12 * r.next();
    if (t0 > 1.05) break;
  }
  return normalizePeak(out, -6);
}

function hooves(seed, { gait = 'gallop', seconds = 3 } = {}) {
  const r = rngSeeded(seed, 'hooves', gait);
  const n = len(seconds);
  const out = new Float32Array(n);
  const stride = { walk: 1.1, trot: 0.62, gallop: 0.42 }[gait] ?? 0.42;
  const pattern = { walk: [0, 0.25, 0.5, 0.75], trot: [0, 0.5], gallop: [0, 0.12, 0.24, 0.4] }[gait] ?? [0, 0.12, 0.24, 0.4];
  for (let s = 0.05; s < seconds - 0.2; s += stride * (1 + 0.04 * (r.next() - 0.5))) {
    for (const p of pattern) {
      const at = len(s + p * stride + 0.008 * (r.next() - 0.5));
      if (at >= n) continue;
      const f = 140 + 60 * r.next();
      const thud = filter(noise(len(0.08), seed, 'hoof', at), biquad('lowpass', 900));
      for (let i = 0; i < thud.length && at + i < n; i++) {
        const t = i / SR;
        out[at + i] += (thud[i] * 0.8 + Math.sin(2 * Math.PI * f * t) * 0.6) * Math.exp(-t / 0.025) * (0.7 + 0.3 * r.next());
      }
    }
  }
  return normalizePeak(filter(out, biquad('highpass', 50)), -6);
}

function beep(seed, { hz = 1000, seconds = 0.18 } = {}) {
  const n = len(seconds);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    out[i] = Math.sin(2 * Math.PI * hz * t) * Math.min(1, t / 0.004) * Math.min(1, (seconds - t) / 0.01);
  }
  return normalizePeak(out, -9);
}

function boing(seed) {
  const r = rngSeeded(seed, 'boing');
  const n = len(0.8);
  const out = new Float32Array(n);
  let ph = 0;
  const f0 = 180 + 80 * r.next();
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const f = f0 * (1 + 1.6 * Math.exp(-t / 0.12)) * (1 + 0.08 * Math.sin(2 * Math.PI * 14 * t) * Math.exp(-t / 0.4));
    ph += (2 * Math.PI * f) / SR;
    out[i] = Math.sin(ph) * Math.exp(-t / 0.25) * Math.min(1, t / 0.003);
  }
  return normalizePeak(out, -6);
}

const MAKERS = { paper, brush, seal, ink, tap, room, wind, rain, air, heartbeat, bubble, tick, static: radioStatic, thunder, gong, bell, drum, coin, abacus, bird, hooves, beep, boing };

/**
 * A sound made in code.
 * @param {string} kind one of SYNTH_KINDS
 * @param {number} seed the variant
 * @param {object} [opts] the kind's options
 * @returns {Float32Array} mono, 48 kHz
 */
export function synthSound(kind, seed = 1, opts = {}) {
  const make = MAKERS[kind];
  if (!make) throw new Error(`no synth sound called '${kind}'; there are ${SYNTH_KINDS.join(', ')}`);
  return make(seed, opts);
}
