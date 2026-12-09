// The instruments the scores are played on, synthesised in code (CC0): each takes a pitch, a length, a velocity
// and a seed, and returns mono samples at SR. The bundled CC0 concert samples are played from sampler.mjs.
import { rngSeeded } from '../engine/runtime/random.js';
import { SR, biquad, filter, noise } from './dsp.mjs';

export const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

// ------------------------------------------------------------------------------------------- pentatonic instruments

/** A plucked string: Karplus-Strong with a tuned fractional delay, a soft excitation and a wooden body. */
export function pluck(f, seconds, velocity, seed, { brightness = 0.55, t60 = 4.5 } = {}) {
  const n = Math.round(seconds * SR);
  const out = new Float32Array(n);
  const D = SR / f;
  const Di = Math.max(2, Math.floor(D - 1));
  const fr = D - Di - 0.5;
  const c = (1 - fr) / (1 + fr);
  const buf = new Float32Array(Di);
  const exc = noise(Di, seed, 'pluck', f);
  const smooth = 1 - brightness * (0.5 + 0.5 * velocity);
  const soft = new Float32Array(Di);
  let lp = 0;
  for (let i = 0; i < Di; i++) {
    lp = lp * smooth + exc[i] * (1 - smooth);
    soft[i] = lp;
  }
  const at = Math.max(1, Math.round(Di * 0.13));
  let mean = 0;
  for (let i = 0; i < Di; i++) {
    buf[i] = soft[i] - 0.85 * soft[(i - at + Di) % Di];
    mean += buf[i] / Di;
  }
  for (let i = 0; i < Di; i++) buf[i] -= mean;
  const g = 10 ** (-3 / (t60 * f));
  let idx = 0;
  let prev = 0;
  let apx = 0;
  let apy = 0;
  for (let i = 0; i < n; i++) {
    const cur = buf[idx];
    const avg = 0.5 * (cur + prev);
    prev = cur;
    const y = c * avg + apx - c * apy;
    apx = avg;
    apy = y;
    buf[idx] = y * g;
    idx = (idx + 1) % Di;
    out[i] = cur;
  }
  let x = filter(out, biquad('peaking', 220, 1.1, 3));
  x = filter(x, biquad('peaking', 1300, 1.4, 2));
  x = filter(x, biquad('highpass', 70));
  const fade = Math.min(n, Math.round(0.05 * SR));
  for (let i = 0; i < fade; i++) x[n - 1 - i] *= i / fade;
  for (let i = 0; i < n; i++) x[i] *= velocity;
  return x;
}

/** An end-blown flute: a few harmonics, breath, a chiff at the start and a vibrato that grows in. */
export function flute(f, seconds, velocity, seed) {
  const n = Math.round(seconds * SR);
  const out = new Float32Array(n);
  const breath = filter(noise(n, seed, 'breath', f), biquad('bandpass', Math.min(6000, f * 2.2), 1.2));
  const r = rngSeeded(seed, 'flute', f);
  const vibRate = 4.6 + 0.8 * r.next();
  let ph = 0;
  const attack = 0.12;
  const release = Math.min(0.35, seconds * 0.3);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const vib = 1 + 0.004 * Math.min(1, Math.max(0, (t - 0.35) / 0.6)) * Math.sin(2 * Math.PI * vibRate * t);
    ph += (2 * Math.PI * f * vib) / SR;
    const env = Math.min(1, t / attack) * Math.min(1, (seconds - t) / release) * (0.85 + 0.15 * Math.sin((Math.PI * t) / seconds));
    const tone = Math.sin(ph) + 0.22 * Math.sin(2 * ph) + 0.08 * Math.sin(3 * ph) + 0.03 * Math.sin(4 * ph);
    const chiff = t < 0.05 ? (1 - t / 0.05) * 0.6 : 0;
    out[i] = env * (tone * 0.6 + breath[i] * (0.18 + chiff) * 2.2) * velocity;
  }
  return filter(out, biquad('lowpass', 5200));
}

/** A drone: the root and its fifth, beating gently, swelling in and out. */
export function drone(f, seconds, level) {
  const n = Math.round(seconds * SR);
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  const partials = [[1, 1], [1.5, 0.45], [2, 0.22], [3, 0.08]];
  const swell = Math.min(3, seconds / 3);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const env = Math.min(1, t / swell) * Math.min(1, (seconds - t) / swell) * level;
    let l = 0;
    let r = 0;
    for (const [m, a] of partials) {
      l += a * Math.sin(2 * Math.PI * (f * m - 0.18) * t);
      r += a * Math.sin(2 * Math.PI * (f * m + 0.18) * t + 0.7);
    }
    const breathe = 0.85 + 0.15 * Math.sin(2 * Math.PI * 0.07 * t);
    L[i] = l * env * breathe * 0.4;
    R[i] = r * env * breathe * 0.4;
  }
  return [filter(L, biquad('lowpass', 900)), filter(R, biquad('lowpass', 900))];
}

export function bell(f, seconds, velocity) {
  const n = Math.round(seconds * SR);
  const out = new Float32Array(n);
  const partials = [[1, 1, 2.2], [2.76, 0.5, 1.2], [5.4, 0.25, 0.6], [8.93, 0.12, 0.3]];
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    let v = 0;
    for (const [m, a, d] of partials) v += a * Math.sin(2 * Math.PI * f * m * t) * Math.exp(-t / d);
    out[i] = v * Math.min(1, t / 0.002) * velocity * 0.35;
  }
  return out;
}

export function drum(seconds, velocity, seed) {
  const n = Math.round(seconds * SR);
  const out = new Float32Array(n);
  const skin = filter(noise(n, seed, 'drum'), biquad('lowpass', 900));
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    out[i] = (Math.sin(2 * Math.PI * 68 * t * (1 - 0.35 * Math.min(1, t / 0.15))) * Math.exp(-t / 0.22) + skin[i] * 0.25 * Math.exp(-t / 0.05)) * velocity;
  }
  return out;
}

export function block(velocity, seed) {
  const n = Math.round(0.12 * SR);
  const x = filter(noise(n, seed, 'block'), biquad('bandpass', 1250, 6));
  for (let i = 0; i < n; i++) x[i] *= Math.exp(-i / (0.018 * SR)) * velocity * 4;
  return x;
}

// ------------------------------------------------------------------------------------------- modern / cinematic instruments

/** Punchy modern kick drum with crisp click transient and tight pitch-swept sub tail. */
export function kick808(velocity, seed, { decay = 0.26, sub = 46 } = {}) {
  const n = Math.round(Math.max(0.35, decay * 2.5) * SR);
  const out = new Float32Array(n);
  const click = filter(noise(Math.round(0.015 * SR), seed, 'kick'), biquad('bandpass', 2400, 1.5));
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const freq = sub + 135 * Math.exp(-t / 0.022);
    ph += (2 * Math.PI * freq) / SR;
    const body = Math.tanh(Math.sin(ph) * 1.55) * Math.exp(-t / decay);
    const atk = i < click.length ? click[i] * Math.exp(-t / 0.004) * 0.65 : 0;
    out[i] = (body * 0.92 + atk) * velocity;
  }
  return out;
}

/** Layered crisp commercial handclap / finger snap (triple micro-flam burst). */
export function clap(velocity, seed) {
  const n = Math.round(0.22 * SR);
  const raw = filter(noise(n, seed, 'clap'), biquad('bandpass', 1750, 1.3));
  const out = new Float32Array(n);
  for (const offset of [0, 0.009, 0.019]) {
    const s = Math.round(offset * SR);
    for (let i = s; i < n; i++) {
      const t = (i - s) / SR;
      const d = offset === 0.019 ? 0.055 : 0.014;
      out[i] += raw[i] * Math.exp(-t / d) * (offset === 0.019 ? 1.15 : 0.75);
    }
  }
  for (let i = 0; i < n; i++) out[i] = Math.tanh(out[i] * 1.4) * velocity * 0.75;
  return out;
}

/** Tight metallic hi-hat tick (closed or short open). */
export function hihat(velocity, seed, { open = false } = {}) {
  const dur = open ? 0.28 : 0.07;
  const n = Math.round(dur * SR);
  const hiss = filter(noise(n, seed, 'hh'), biquad('highpass', 7200));
  const out = new Float32Array(n);
  const d = open ? 0.085 : 0.016;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const ring = (Math.sin(2 * Math.PI * 5240 * t) + Math.sin(2 * Math.PI * 7820 * t)) * 0.14;
    out[i] = (hiss[i] * 0.85 + ring) * Math.exp(-t / d) * velocity * 0.45;
  }
  return out;
}

/** Tight wooden/snare rimshot for editorial groove and chamber march. */
export function rimshot(velocity, seed) {
  const n = Math.round(0.11 * SR);
  const snap = filter(noise(n, seed, 'rim'), biquad('bandpass', 2200, 2.5));
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const body = Math.sin(2 * Math.PI * 390 * t) * Math.exp(-t / 0.014) + Math.sin(2 * Math.PI * 820 * t) * Math.exp(-t / 0.008) * 0.6;
    out[i] = (body * 0.5 + snap[i] * Math.exp(-t / 0.022) * 1.8) * velocity * 0.65;
  }
  return out;
}

/** Warm deep sub-bass / analog synth bass note. */
export function synthBass(f, seconds, velocity) {
  const n = Math.round(seconds * SR);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const env = Math.min(1, t / 0.008) * Math.min(1, (seconds - t) / 0.06) * Math.exp(-t / Math.max(0.25, seconds * 0.9));
    const wave = Math.sin(2 * Math.PI * f * t) * 0.72 + Math.sin(2 * Math.PI * f * 2 * t) * 0.28 + Math.sin(2 * Math.PI * f * 3 * t) * 0.09;
    out[i] = Math.tanh(wave * 1.3) * env * velocity * 0.75;
  }
  return filter(out, biquad('lowpass', Math.max(260, f * 4.2)));
}

/** Woody modern marimba / kalimba pluck (editorial Vox & SaaS product demo). */
export function marimba(f, seconds, velocity, seed) {
  const n = Math.round(Math.min(1.6, seconds) * SR);
  const out = new Float32Array(n);
  const tap = filter(noise(Math.round(0.008 * SR), seed, 'mar'), biquad('bandpass', f * 3.5, 2));
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const v = Math.sin(2 * Math.PI * f * t) * Math.exp(-t / 0.28)
      + 0.22 * Math.sin(2 * Math.PI * f * 3.98 * t) * Math.exp(-t / 0.045)
      + (i < tap.length ? tap[i] * 0.25 : 0);
    out[i] = v * Math.min(1, t / 0.003) * velocity * 0.68;
  }
  return out;
}

/** Intimate felt piano (cinematic travel, lookbook, documentary ostinato). */
export function feltPiano(f, seconds, velocity, seed, { muted = false } = {}) {
  const n = Math.round(seconds * SR);
  const out = new Float32Array(n);
  const thump = filter(noise(Math.round(0.018 * SR), seed, 'fp'), biquad('lowpass', 650));
  const decay = muted ? 0.42 : Math.max(1.2, seconds * 0.72);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const env = Math.min(1, t / 0.012) * Math.min(1, (seconds - t) / 0.08);
    const tone = Math.sin(2 * Math.PI * f * t) * Math.exp(-t / decay)
      + 0.32 * Math.sin(2 * Math.PI * f * 2 * t) * Math.exp(-t / (decay * 0.55))
      + 0.1 * Math.sin(2 * Math.PI * f * 3 * t) * Math.exp(-t / (decay * 0.3));
    const fel = i < thump.length ? thump[i] * Math.exp(-t / 0.006) * 0.35 : 0;
    out[i] = (tone * 0.55 + fel) * env * velocity;
  }
  return filter(out, biquad('lowpass', muted ? 1400 : 2800));
}

/** Warm stereo cinematic analog pad chord (Lydian / Major-7th horizon swells). */
export function warmPad(midis, seconds, velocity) {
  const n = Math.round(seconds * SR);
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  const atk = Math.min(1.4, seconds * 0.35);
  const rel = Math.min(1.6, seconds * 0.35);
  const freqs = midis.map(hz);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const env = Math.min(1, t / atk) * Math.min(1, (seconds - t) / rel) * velocity;
    let l = 0;
    let r = 0;
    for (let k = 0; k < freqs.length; k++) {
      const f = freqs[k];
      const det = 0.0028 * (k % 2 === 0 ? 1 : -1);
      l += Math.sin(2 * Math.PI * f * (1 - det) * t) + 0.25 * Math.sin(2 * Math.PI * f * 2 * (1 - det) * t);
      r += Math.sin(2 * Math.PI * f * (1 + det) * t + 0.5) + 0.25 * Math.sin(2 * Math.PI * f * 2 * (1 + det) * t + 0.5);
    }
    L[i] = (l / freqs.length) * env * 0.42;
    R[i] = (r / freqs.length) * env * 0.42;
  }
  return [filter(L, biquad('lowpass', 1450)), filter(R, biquad('lowpass', 1450))];
}

/** Expressive bowed cello/viola (Wong Kar-wai 3/4 waltz & documentary pedal). */
export function bowedString(f, seconds, velocity, seed) {
  const n = Math.round(seconds * SR);
  const out = new Float32Array(n);
  const rosin = filter(noise(n, seed, 'bow', f), biquad('bandpass', Math.min(3500, f * 3), 2));
  let ph = 0;
  const atk = Math.min(0.28, seconds * 0.28);
  const rel = Math.min(0.35, seconds * 0.3);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const vib = 1 + 0.0055 * Math.min(1, Math.max(0, (t - 0.22) / 0.45)) * Math.sin(2 * Math.PI * 5.2 * t);
    ph += (2 * Math.PI * f * vib) / SR;
    // Rich odd+even saw-like bowed harmonic spectrum
    const tone = Math.sin(ph) + 0.52 * Math.sin(2 * ph) + 0.28 * Math.sin(3 * ph) + 0.14 * Math.sin(4 * ph) + 0.07 * Math.sin(5 * ph);
    const env = Math.min(1, t / atk) * Math.min(1, (seconds - t) / rel);
    out[i] = (tone * 0.36 + rosin[i] * 0.06) * env * velocity;
  }
  return filter(out, biquad('lowpass', Math.min(3400, f * 5.2)));
}

/** Dry staccato classical pizzicato string (Wes Anderson diorama). */
export function pizzicato(f, seconds, velocity, seed) {
  const n = Math.round(Math.min(0.65, seconds) * SR);
  const out = new Float32Array(n);
  const snap = filter(noise(Math.round(0.008 * SR), seed, 'pizz'), biquad('bandpass', f * 2.5, 1.5));
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const v = Math.sin(2 * Math.PI * f * t) * Math.exp(-t / 0.14)
      + 0.45 * Math.sin(2 * Math.PI * f * 2 * t) * Math.exp(-t / 0.085)
      + 0.22 * Math.sin(2 * Math.PI * f * 3 * t) * Math.exp(-t / 0.045)
      + (i < snap.length ? snap[i] * 0.22 : 0);
    out[i] = v * Math.min(1, t / 0.003) * velocity * 0.55;
  }
  return out;
}

/** Sparkling glockenspiel / celesta chime (Wes Anderson diorama). */
export function glockenspiel(f, seconds, velocity) {
  const n = Math.round(Math.min(1.8, seconds) * SR);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const v = Math.sin(2 * Math.PI * f * t) * Math.exp(-t / 0.55)
      + 0.32 * Math.sin(2 * Math.PI * f * 2.756 * t) * Math.exp(-t / 0.12)
      + 0.12 * Math.sin(2 * Math.PI * f * 5.404 * t) * Math.exp(-t / 0.04);
    out[i] = v * Math.min(1, t / 0.002) * velocity * 0.38;
  }
  return out;
}

/** Woody upright walking double bass (1940s Film Noir jazz). */
export function uprightBass(f, seconds, velocity, seed) {
  const n = Math.round(seconds * SR);
  const out = new Float32Array(n);
  const finger = filter(noise(Math.round(0.014 * SR), seed, 'ub'), biquad('bandpass', 420, 1.2));
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const env = Math.min(1, t / 0.008) * Math.min(1, (seconds - t) / 0.06);
    const v = Math.sin(2 * Math.PI * f * t) * Math.exp(-t / 0.42)
      + 0.48 * Math.sin(2 * Math.PI * f * 2 * t) * Math.exp(-t / 0.22)
      + 0.16 * Math.sin(2 * Math.PI * f * 3 * t) * Math.exp(-t / 0.12)
      + (i < finger.length ? finger[i] * 0.3 : 0);
    out[i] = v * env * velocity * 0.72;
  }
  return filter(out, biquad('lowpass', 820));
}

/** Smoky 1940s jazz vibraphone with signature slow motor tremolo (5.2 Hz AM). */
export function vibraphone(f, seconds, velocity) {
  const n = Math.round(seconds * SR);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const motor = 0.72 + 0.28 * Math.sin(2 * Math.PI * 5.2 * t);
    const v = (Math.sin(2 * Math.PI * f * t) * Math.exp(-t / 1.45)
      + 0.18 * Math.sin(2 * Math.PI * f * 4 * t) * Math.exp(-t / 0.14)) * motor;
    out[i] = v * Math.min(1, t / 0.006) * Math.min(1, (seconds - t) / 0.1) * velocity * 0.42;
  }
  return out;
}

/** Swung jazz brushed ride cymbal (1940s Film Noir). */
export function brushRide(velocity, seed, { accent = false } = {}) {
  const n = Math.round(0.26 * SR);
  const sizzle = filter(noise(n, seed, 'ride'), biquad('bandpass', 6200, 1.1));
  const out = new Float32Array(n);
  const d = accent ? 0.095 : 0.055;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const ping = Math.sin(2 * Math.PI * 3120 * t) * Math.exp(-t / 0.025) * (accent ? 0.18 : 0.08);
    out[i] = (sizzle[i] * Math.exp(-t / d) * 0.55 + ping) * velocity * 0.36;
  }
  return out;
}

/** Deep cinematic taiko boom (landscape / brand anthem climax). */
export function taiko(velocity, seed) {
  const n = Math.round(0.95 * SR);
  const skin = filter(noise(n, seed, 'taiko'), biquad('lowpass', 620));
  const out = new Float32Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const freq = 52 + 48 * Math.exp(-t / 0.045);
    ph += (2 * Math.PI * freq) / SR;
    out[i] = (Math.tanh(Math.sin(ph) * 1.4) * Math.exp(-t / 0.34) + skin[i] * 0.35 * Math.exp(-t / 0.04)) * velocity * 0.9;
  }
  return out;
}

// ------------------------------------------------------------------------------------------- anthem instruments

/** Deep cinematic sub-drop boom for an anthem's silent release frame. */
export function cinemaBoom(velocity, seed) {
  const n = Math.round(2.6 * SR);
  const out = new Float32Array(n);
  const air = filter(noise(Math.round(0.45 * SR), seed, 'boom'), biquad('lowpass', 240));
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const freq = 32 + 54 * Math.exp(-t / 0.09);
    ph += (2 * Math.PI * freq) / SR;
    const body = Math.tanh(Math.sin(ph) * 1.35) * Math.exp(-t / 0.85) * Math.min(1, t / 0.008);
    const puff = i < air.length ? air[i] * Math.exp(-t / 0.14) * 0.55 : 0;
    out[i] = (body * 0.9 + puff) * velocity;
  }
  return out;
}

/** Dry orchestral concert snare hit for accelerating climax drum rolls. */
export function concertSnare(velocity, seed) {
  const n = Math.round(0.24 * SR);
  const wires = filter(noise(n, seed, 'snare'), biquad('bandpass', 2600, 1.1));
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const shell = Math.sin(2 * Math.PI * (195 + 65 * Math.exp(-t / 0.012)) * t) * Math.exp(-t / 0.042);
    out[i] = Math.tanh((shell * 0.45 + wires[i] * Math.exp(-t / 0.068) * 1.45) * 1.2) * velocity * 0.72;
  }
  return out;
}

/** Resonant warm bronze gong / concert chime for luminous anthem endings. */
export function bronzeGong(f, seconds, velocity, seed) {
  const n = Math.round(seconds * SR);
  const out = new Float32Array(n);
  const strike = filter(noise(Math.round(0.04 * SR), seed, 'gong'), biquad('bandpass', f * 3.2, 1.8));
  const partials = [
    [1.0, 1.0, 2.8],
    [1.003, 0.7, 2.6],
    [1.5, 0.42, 2.1],
    [2.01, 0.34, 1.7],
    [2.71, 0.22, 1.2],
    [3.98, 0.12, 0.8],
  ];
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    let v = 0;
    for (const [m, a, d] of partials) v += a * Math.sin(2 * Math.PI * f * m * t) * Math.exp(-t / d);
    const hit = i < strike.length ? strike[i] * Math.exp(-t / 0.014) * 0.35 : 0;
    out[i] = (v * 0.28 + hit) * Math.min(1, t / 0.008) * Math.min(1, (seconds - t) / 0.35) * velocity;
  }
  return filter(out, biquad('lowpass', 2600));
}
