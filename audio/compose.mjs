// Music composed in code: original scores written to a film's timeline (CC0).
// Supports eight distinct musical worlds so each genre & aesthetic has its own unmistakable sonic identity:
//   pentatonic     Chinese pentatonic guqin/pipa pluck, xiao flute, bell, frame drum (explainers, ink-wash)
//   stomp          Apple/Nike high-energy percussion: 808 kick, layered clap, 16th hi-hat, sub-bass, silence drop
//   groove         Modern editorial Vox/product demo: woody marimba, Rhodes chords, fingered bass, rimshot
//   cinematic      Widescreen landscape/lookbook/anthem: felt piano, warm Lydian pads, horizon sub-swell, taiko
//   anthem         Accelerating match-cut anthem: airy drone -> 2-beat taiko -> 1-beat drive -> half-beat roll -> bronze gong release
//   waltz-noir     Wong Kar-wai midnight HK: 3/4 melancholic minor string waltz, cello pulse, expressive viola
//   chamber-whimsy Wes Anderson diorama: dry staccato pizzicato, glockenspiel, harpsichord, crisp snare march
//   jazz-noir      1940s Film Noir: walking upright double bass, smoky tremolo vibraphone, swung brushed ride
//   doc-pulse      Investigative documentary: understated pulsing muted piano ostinato & solemn cello pedal
//   chrono-pulse   Clean noise-free dark-tech pulse: warm sine sub, plucked piano/harp arpeggios, soft harmonic step chimes
import { rngSeeded } from '../engine/runtime/random.js';
import { SR, addInto, biquad, filter, noise, normalizePeak, pan, reverb } from './dsp.mjs';
import { sampleChord, sampleFx, sampleHit, sampleNote } from './sampler.mjs';

export const MODES = { gong: [0, 2, 4, 7, 9], shang: [0, 2, 5, 7, 10], jue: [0, 3, 5, 8, 10], zhi: [0, 2, 5, 7, 9], yu: [0, 3, 5, 7, 10] };

export const WORLDS = Object.freeze({
  pentatonic: 'Chinese pentatonic guqin, bamboo flute, bronze bell and frame drum',
  stomp: 'percussive kinetic stomp: punchy kick, crisp handclap, 16th hi-hat, sub-bass and silence drops',
  groove: 'modern editorial groove: woody marimba, warm Rhodes chords, bass pocket and crisp rimshot',
  cinematic: 'widescreen atmospheric cinema: intimate felt piano, warm Lydian pad swells and sweeping taiko',
  anthem: 'accelerating match-cut anthem: airy swell, 2-beat to 1-beat to half-beat taiko & snare build, silent bronze gong release',
  'waltz-noir': '3/4 melancholic midnight waltz: bowed minor strings, plucked cello pulse and wet night reverb',
  'chamber-whimsy': 'dry symmetrical chamber score: staccato pizzicato strings, glockenspiel, harpsichord and toy snare',
  'jazz-noir': '1940s smoky midnight jazz: walking upright bass, tremolo vibraphone minor-9th chords and brushed ride',
  'doc-pulse': 'understated documentary bed: pulsing muted piano ostinato and solemn sustained cello',
  'chrono-pulse': 'clean noise-free tech chronicle pulse: warm sub-bass, soft piano/harp arpeggios, ambient chords and crystalline milestone chimes',
});

export const MOODS = {
  calm: { mode: 'gong', root: 50, bpm: 63, lead: 'pluck', second: 'flute', drone: 0.12, perc: null, bells: 0.15, density: 0.5, note: 'quiet, open, unhurried: stories, philosophy, landscapes' },
  wonder: { mode: 'zhi', root: 55, bpm: 66, lead: 'flute', second: 'pluck', drone: 0.1, perc: null, bells: 0.4, density: 0.5, note: 'curiosity and discovery: science, nature, a reveal' },
  sorrow: { mode: 'yu', root: 45, bpm: 56, lead: 'flute', second: 'pluck', drone: 0.14, perc: null, bells: 0, density: 0.38, note: 'loss, the past, endings' },
  tension: { mode: 'yu', root: 40, bpm: 72, lead: 'pluck', second: null, drone: 0.16, perc: 'drum', bells: 0, density: 0.55, note: 'conflict, danger, mystery' },
  bright: { mode: 'gong', root: 55, bpm: 84, lead: 'pluck', second: 'flute', drone: 0.07, perc: 'block', bells: 0.2, density: 0.65, note: 'light, playful, everyday life' },
  epic: { mode: 'yu', root: 38, bpm: 76, lead: 'flute', second: 'pluck', drone: 0.18, perc: 'drum', bells: 0.1, density: 0.55, note: 'history, battles, the rise and fall of states' },
};

const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

// ------------------------------------------------------------------------------------------- pentatonic instruments

/** A plucked string: Karplus-Strong with a tuned fractional delay, a soft excitation and a wooden body. */
function pluck(f, seconds, velocity, seed, { brightness = 0.55, t60 = 4.5 } = {}) {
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
function flute(f, seconds, velocity, seed) {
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
function drone(f, seconds, level) {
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

function bell(f, seconds, velocity) {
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

function drum(seconds, velocity, seed) {
  const n = Math.round(seconds * SR);
  const out = new Float32Array(n);
  const skin = filter(noise(n, seed, 'drum'), biquad('lowpass', 900));
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    out[i] = (Math.sin(2 * Math.PI * 68 * t * (1 - 0.35 * Math.min(1, t / 0.15))) * Math.exp(-t / 0.22) + skin[i] * 0.25 * Math.exp(-t / 0.05)) * velocity;
  }
  return out;
}

function block(velocity, seed) {
  const n = Math.round(0.12 * SR);
  const x = filter(noise(n, seed, 'block'), biquad('bandpass', 1250, 6));
  for (let i = 0; i < n; i++) x[i] *= Math.exp(-i / (0.018 * SR)) * velocity * 4;
  return x;
}

// ------------------------------------------------------------------------------------------- modern / cinematic instruments

/** Punchy modern kick drum with crisp click transient and tight pitch-swept sub tail. */
function kick808(velocity, seed, { decay = 0.26, sub = 46 } = {}) {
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
function clap(velocity, seed) {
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
function hihat(velocity, seed, { open = false } = {}) {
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
function rimshot(velocity, seed) {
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
function synthBass(f, seconds, velocity) {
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
function marimba(f, seconds, velocity, seed) {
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
function feltPiano(f, seconds, velocity, seed, { muted = false } = {}) {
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
function warmPad(midis, seconds, velocity) {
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
function bowedString(f, seconds, velocity, seed) {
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
function pizzicato(f, seconds, velocity, seed) {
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
function glockenspiel(f, seconds, velocity) {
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
function uprightBass(f, seconds, velocity, seed) {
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
function vibraphone(f, seconds, velocity) {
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
function brushRide(velocity, seed, { accent = false } = {}) {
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
function taiko(velocity, seed) {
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

// ------------------------------------------------------------------------------------------- sections & helpers

export function sectionsOf(timeline) {
  const duration = timeline.duration;
  const lines = timeline.lines ?? [];
  const first = lines[0]?.start ?? Math.min(2, duration);
  const last = lines.at(-1)?.end ?? duration;
  const out = [{ from: 0, to: first, kind: 'open', index: 0 }];
  const chapters = timeline.chapters?.length ? timeline.chapters : [{ start: first, end: last }];
  chapters.forEach((c, i) => {
    const next = chapters[i + 1];
    out.push({ from: i === 0 ? first : c.start, to: next ? next.start : last, kind: 'chapter', index: i });
  });
  out.push({ from: last, to: duration, kind: 'close', index: 0 });
  return out.filter((s) => s.to - s.from > 0.05);
}

export function gridSections(timeline) {
  const bar = (60 / timeline.bpm) * (timeline.beatsPerBar ?? 4);
  const start = timeline.beats[0] ?? 0;
  const duration = timeline.duration;
  const close = Math.max(start + bar, start + Math.floor((duration - start - 2 * bar) / bar + 1e-6) * bar);
  return [
    { from: 0, to: start + bar, kind: 'open', index: 0 },
    { from: start + bar, to: close, kind: 'chapter', index: 0 },
    { from: close, to: duration, kind: 'close', index: 0 },
  ].filter((s) => s.to - s.from > 0.05);
}

const gridOf = (timeline) => (Array.isArray(timeline.beats) && timeline.beats.length > 1 && Number(timeline.bpm) > 0 ? timeline : null);

function finishScore(L, R, duration, { room = 0.72, damp = 0.4, wet = 0.26, fadeIn = 0.8, fadeOut = 2.0 } = {}) {
  const [wl, wr] = reverb(L, R, { room, damp, wet, dry: 0.94, width: 1, tail: 0.5 });
  const total = Math.round(duration * SR);
  const left = wl.slice(0, total);
  const right = wr.slice(0, total);
  for (let i = 0; i < total; i++) {
    const t = i / SR;
    const g = Math.min(1, t / Math.max(0.01, fadeIn)) * Math.min(1, (duration - t) / Math.max(0.01, fadeOut));
    left[i] *= g;
    right[i] *= g;
  }
  let p = 0;
  for (let i = 0; i < total; i++) p = Math.max(p, Math.abs(left[i]), Math.abs(right[i]));
  if (p > 0) {
    const g = 10 ** (-3 / 20) / p;
    for (let i = 0; i < total; i++) {
      left[i] *= g;
      right[i] *= g;
    }
  }
  return { left, right };
}

// ------------------------------------------------------------------------------------------- world composers

function composeStomp(timeline, { mood, seed }) {
  const duration = timeline.duration;
  const n = Math.round((duration + 0.5) * SR);
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  const grid = gridOf(timeline);
  const bpm = grid ? grid.bpm : 126;
  const beat = 60 / bpm;
  const bpb = grid?.beatsPerBar ?? 4;
  const bar = beat * bpb;
  const t0 = grid?.beats[0] ?? 0;
  const place = (mono, at, panTo, g = 1) => {
    if (at < -0.01 || at >= duration) return;
    const [l, rr] = pan(mono, panTo);
    const s = Math.max(0, Math.round(at * SR));
    addInto(L, l, s, g);
    addInto(R, rr, s, g);
  };
  // Optional comedic / dramatic silence window (timeline.silence: [[from, to]] or marks with kind 'pause')
  const silences = (timeline.marks ?? []).filter((m) => m.kind === 'pause').map((m) => [m.start, m.end]);
  const isSilent = (t) => silences.some(([a, b]) => t >= a - 0.02 && t < b - 0.02);
  const bassSeq = [45, 45, 48, 50, 45, 45, 52, 50]; // A minor driving stomp riff
  const totalBeats = Math.floor((duration - t0) / beat);
  const closeAt = Math.max(t0 + bar, duration - bar * 1.5);
  for (let b = 0; b <= totalBeats; b++) {
    const at = t0 + b * beat;
    if (at >= duration - 0.1) break;
    if (isSilent(at)) continue;
    const pos = b % bpb;
    if (at >= closeAt) {
      // Hero impact lockup hit on the first beat of the close, then clean ring-out
      if (pos === 0 && at - closeAt < beat * 1.1) {
        place(kick808(1.0, seed + 901, { decay: 0.55, sub: 42 }), at, 0, 1.0);
        place(clap(0.85, seed + 902), at, 0, 0.7);
        place(synthBass(hz(33), Math.min(2.2, duration - at), 0.85), at, 0, 0.85);
        const [pl, pr] = warmPad([57, 64, 69, 72], Math.min(2.4, duration - at), 0.42);
        addInto(L, pl, Math.round(at * SR));
        addInto(R, pr, Math.round(at * SR));
      }
      continue;
    }
    // Kick on 1 & 3 + energetic syncopation on the "and" of 3
    if (pos === 0 || pos === 2) place(kick808(pos === 0 ? 0.95 : 0.82, seed + b * 3), at, 0, 0.95);
    if (pos === 2 && b >= bpb) place(kick808(0.62, seed + b * 3 + 1, { decay: 0.16 }), at + beat * 0.5, 0, 0.85);
    // Crisp layered handclap / snap on 2 & 4
    if (pos === 1 || pos === 3) place(clap(0.85, seed + b * 5), at, pos === 1 ? -0.15 : 0.15, 0.85);
    // Crisp 8th / 16th hi-hat pocket (intensifies after opening bar)
    place(hihat(pos === 0 ? 0.6 : 0.42, seed + b * 7), at, 0.25, 0.55);
    if (!isSilent(at + beat * 0.5)) {
      place(hihat(0.35, seed + b * 7 + 1, { open: pos === 3 }), at + beat * 0.5, 0.28, 0.52);
    }
    if (b >= bpb * 2 && !isSilent(at + beat * 0.25)) {
      place(hihat(0.24, seed + b * 7 + 2), at + beat * 0.25, 0.2, 0.42);
      place(hihat(0.26, seed + b * 7 + 3), at + beat * 0.75, 0.3, 0.45);
    }
    // Tight minor sub-bass stabs locked to kicks
    if (pos === 0 || pos === 2) {
      const note = bassSeq[Math.floor(b / 2) % bassSeq.length];
      place(synthBass(hz(note), beat * 0.85, pos === 0 ? 0.72 : 0.58), at, 0, 0.75);
    }
    // Accent rim click on off-beat for kinetic typography snap
    if (pos === 3 && b >= bpb) place(rimshot(0.5, seed + b * 11), at + beat * 0.5, -0.3, 0.5);
  }
  const plan = [
    { section: 'open', from: 0, to: Math.min(duration, t0 + bar), lead: 'stomp-kick' },
    { section: 'chapter', from: Math.min(duration, t0 + bar), to: closeAt, lead: 'stomp-groove' },
    { section: 'close', from: closeAt, to: duration, lead: 'impact-drop' },
  ];
  const { left, right } = finishScore(L, R, duration, { room: 0.32, damp: 0.55, wet: 0.12, fadeIn: 0.02, fadeOut: 0.6 });
  return { left, right, mood, world: 'stomp', plan };
}

function composeGroove(timeline, { mood, seed }) {
  const duration = timeline.duration;
  const n = Math.round((duration + 0.5) * SR);
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  const grid = gridOf(timeline);
  const bpm = grid ? grid.bpm : 114;
  const beat = 60 / bpm;
  const bpb = grid?.beatsPerBar ?? 4;
  const lines = timeline.lines ?? [];
  const speaking = (t) => lines.some((l) => t >= l.start - 0.1 && t < l.end + 0.2);
  const place = (mono, at, panTo, g = 1) => {
    if (at < 0 || at >= duration) return;
    const [l, rr] = pan(mono, panTo);
    addInto(L, l, Math.round(at * SR), g);
    addInto(R, rr, Math.round(at * SR), g);
  };
  // Modern editorial Dorian chord cycle: Dm9 -> G13 -> Am7 -> Cmaj9
  const chords = [
    { bass: 38, notes: [62, 65, 69, 72, 76] },
    { bass: 43, notes: [62, 65, 67, 71, 76] },
    { bass: 45, notes: [64, 67, 69, 72, 76] },
    { bass: 48, notes: [64, 67, 71, 74, 79] },
  ];
  const r = rngSeeded(seed, 'groove');
  const totalBeats = Math.floor(duration / beat);
  for (let b = 0; b <= totalBeats; b++) {
    const at = b * beat;
    if (at >= duration - 0.35) break;
    const barIdx = Math.floor(b / bpb);
    const pos = b % bpb;
    const ch = chords[barIdx % chords.length];
    const quiet = speaking(at);
    const q = quiet ? 0.62 : 1;
    // Kick + rimshot crisp editorial beat
    if (pos === 0) place(kick808(0.65 * q, seed + b * 2, { decay: 0.18, sub: 50 }), at, 0, 0.72);
    if (pos === 2) place(kick808(0.42 * q, seed + b * 2 + 1, { decay: 0.14, sub: 52 }), at + beat * 0.5, 0, 0.55);
    if (pos === 1 || pos === 3) place(rimshot(0.55 * q, seed + b * 3), at, pos === 1 ? -0.2 : 0.2, 0.52);
    place(hihat(0.28 * q, seed + b * 5), at + beat * 0.5, 0.3, 0.42);
    // Warm fingered bass on beats 1 and syncopated 3.5
    if (pos === 0) place(synthBass(hz(ch.bass), beat * 1.7, 0.6 * q), at, -0.05, 0.65);
    if (pos === 2) place(synthBass(hz(ch.bass + 7), beat * 0.85, 0.45 * q), at + beat * 0.5, -0.05, 0.55);
    // Woody marimba syncopated editorial motif
    const mNote = ch.notes[(b + Math.floor(r.next() * 2)) % ch.notes.length];
    place(marimba(hz(mNote), beat * 1.1, 0.55 * q, seed + b * 7), at, pos % 2 === 0 ? -0.35 : 0.35, 0.62);
    if (!quiet && (pos === 0 || pos === 2)) {
      const m2 = ch.notes[(b + 2) % ch.notes.length];
      place(marimba(hz(m2), beat * 0.75, 0.42, seed + b * 7 + 1), at + beat * 0.5, 0.25, 0.52);
    }
    // Soft Rhodes / felt chord cushion on bar start
    if (pos === 0) {
      for (const midi of ch.notes.slice(0, 3)) {
        place(feltPiano(hz(midi), beat * 3.4, 0.22 * q, seed + midi + barIdx), at, 0.1, 0.45);
      }
    }
  }
  const { left, right } = finishScore(L, R, duration, { room: 0.45, damp: 0.5, wet: 0.16, fadeIn: 0.08, fadeOut: 1.2 });
  return { left, right, mood, world: 'groove', plan: [{ section: 'groove', from: 0, to: duration, lead: 'marimba' }] };
}

function composeCinematic(timeline, { mood, seed }) {
  const duration = timeline.duration;
  const n = Math.round((duration + 0.5) * SR);
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  const grid = gridOf(timeline);
  const bpm = grid ? grid.bpm : 84;
  const beat = 60 / bpm;
  const bpb = grid?.beatsPerBar ?? 4;
  const bar = beat * bpb;
  const silences = (timeline.marks ?? []).filter((m) => m.kind === 'pause').map((m) => [m.start, m.end]);
  const isSilent = (t) => silences.some(([a, b]) => t >= a - 0.02 && t < b - 0.02);
  const place = (mono, at, panTo, g = 1) => {
    if (at < 0 || at >= duration) return;
    const [l, rr] = pan(mono, panTo);
    addInto(L, l, Math.round(at * SR), g);
    addInto(R, rr, Math.round(at * SR), g);
  };
  // Soaring Lydian / Major-7th widescreen progression: Fmaj7 -> G6 -> Am9 -> Cmaj9
  const prog = [
    { bass: 41, pad: [53, 57, 60, 64], arp: [65, 69, 72, 76, 72, 69] },
    { bass: 43, pad: [55, 59, 62, 64], arp: [67, 71, 74, 76, 74, 71] },
    { bass: 45, pad: [57, 60, 64, 67], arp: [69, 72, 76, 79, 76, 72] },
    { bass: 48, pad: [60, 64, 67, 71], arp: [72, 76, 79, 83, 79, 76] },
  ];
  const bars = Math.ceil(duration / bar);
  for (let bi = 0; bi < bars; bi++) {
    const tBar = bi * bar;
    if (tBar >= duration - 0.2) break;
    const ch = prog[bi % prog.length];
    const progress = tBar / Math.max(1, duration);
    const climax = progress >= 0.32 && progress < 0.72;
    const finale = progress >= 0.72;
    if (!isSilent(tBar)) {
      const padLen = Math.min(bar * 1.15, duration - tBar);
      const [pl, pr] = warmPad(ch.pad, padLen, climax ? 0.56 : finale ? 0.62 : 0.36);
      addInto(L, pl, Math.round(tBar * SR));
      addInto(R, pr, Math.round(tBar * SR));
      // Deep horizon sub-bass bloom
      place(synthBass(hz(ch.bass - 12), Math.min(bar * 0.95, duration - tBar), climax ? 0.58 : 0.42), tBar, 0, 0.65);
    }
    // Intimate felt piano arpeggios & resonant chord strikes
    for (let k = 0; k < bpb * 2; k++) {
      const at = tBar + k * (beat * 0.5);
      if (at >= duration - 0.3 || isSilent(at)) continue;
      if (k % 2 === 0 || climax) {
        const midi = ch.arp[k % ch.arp.length];
        place(feltPiano(hz(midi), beat * 2.2, (k === 0 ? 0.62 : 0.42) * (finale ? 0.85 : 1), seed + bi * 19 + k), at, (k % 2 === 0 ? -0.25 : 0.25), 0.7);
      }
    }
    // Cinematic taiko momentum during the escalating montage act + hero reveal hit
    if (climax) {
      for (let k = 0; k < bpb; k++) {
        const at = tBar + k * beat;
        if (at >= duration - 0.3 || isSilent(at)) continue;
        if (k === 0 || k === 2) place(taiko(k === 0 ? 0.85 : 0.58, seed + bi * 11 + k), at, 0, 0.78);
        if (k === 3) place(taiko(0.42, seed + bi * 11 + 9), at + beat * 0.5, 0.15, 0.62);
      }
    } else if (finale && bi === Math.floor(bars * 0.72) && !isSilent(tBar)) {
      place(taiko(0.95, seed + 888), tBar, 0, 0.92);
    }
  }
  const { left, right } = finishScore(L, R, duration, { room: 0.88, damp: 0.32, wet: 0.38, fadeIn: 0.5, fadeOut: 2.2 });
  return { left, right, mood, world: 'cinematic', plan: [{ section: 'cinematic', from: 0, to: duration, lead: 'felt-piano & pad' }] };
}

function composeWaltzNoir(timeline, { mood, seed }) {
  const duration = timeline.duration;
  const n = Math.round((duration + 0.5) * SR);
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  const beat = 60 / 92; // Classic 3/4 melancholic waltz pulse
  const bar = beat * 3;
  const lines = timeline.lines ?? [];
  const speaking = (t) => lines.some((l) => t >= l.start - 0.1 && t < l.end + 0.2);
  const place = (mono, at, panTo, g = 1) => {
    if (at < 0 || at >= duration) return;
    const [l, rr] = pan(mono, panTo);
    addInto(L, l, Math.round(at * SR), g);
    addInto(R, rr, Math.round(at * SR), g);
  };
  // D harmonic minor nostalgic 3/4 waltz progression (oom-pah-pah)
  const prog = [
    { bass: 38, chord: [57, 62, 65], mel: [69, 68, 69] }, // Dm
    { bass: 43, chord: [58, 62, 67], mel: [70, 69, 67] }, // Gm
    { bass: 45, chord: [57, 61, 64], mel: [69, 67, 64] }, // A7
    { bass: 38, chord: [57, 62, 65], mel: [65, 64, 62] }, // Dm
    { bass: 46, chord: [58, 62, 65], mel: [70, 74, 72] }, // Bbmaj7
    { bass: 45, chord: [57, 61, 67], mel: [69, 67, 65] }, // A7
  ];
  const bars = Math.ceil(duration / bar);
  for (let bi = 0; bi < bars; bi++) {
    const tBar = bi * bar;
    if (tBar >= duration - 0.4) break;
    const ch = prog[bi % prog.length];
    const quiet = speaking(tBar);
    const q = quiet ? 0.68 : 1;
    // Beat 1: deep plucked + bowed cello bass ("oom")
    place(uprightBass(hz(ch.bass), beat * 1.4, 0.72 * q, seed + bi * 5), tBar, -0.1, 0.78);
    // Beats 2 & 3: yearning minor string chord ("pah - pah")
    for (const k of [1, 2]) {
      const at = tBar + k * beat;
      if (at >= duration - 0.3) continue;
      for (const m of ch.chord) {
        place(bowedString(hz(m), beat * 0.92, (k === 1 ? 0.34 : 0.28) * q, seed + bi * 13 + m), at, 0.15, 0.58);
      }
    }
    // Expressive high viola/violin lamenting phrase (lingers gently across bars)
    if (!quiet || bi % 2 === 0) {
      const melNote = ch.mel[0];
      const nextNote = ch.mel[2];
      place(bowedString(hz(melNote + 12), beat * 1.9, 0.48 * q, seed + bi * 23), tBar + beat * 0.04, -0.25, 0.65);
      if (tBar + beat * 2 < duration - 0.5) {
        place(bowedString(hz(nextNote + 12), beat * 1.05, 0.4 * q, seed + bi * 29), tBar + beat * 2, -0.2, 0.58);
      }
    }
  }
  const { left, right } = finishScore(L, R, duration, { room: 0.9, damp: 0.35, wet: 0.42, fadeIn: 0.8, fadeOut: 2.5 });
  return { left, right, mood, world: 'waltz-noir', plan: [{ section: 'waltz', from: 0, to: duration, lead: '3/4 minor strings' }] };
}

function composeChamberWhimsy(timeline, { mood, seed }) {
  const duration = timeline.duration;
  const n = Math.round((duration + 0.5) * SR);
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  const beat = 60 / 116; // Crisp jaunty Wes Anderson storybook march
  const bpb = 4;
  const lines = timeline.lines ?? [];
  const speaking = (t) => lines.some((l) => t >= l.start - 0.1 && t < l.end + 0.2);
  const place = (mono, at, panTo, g = 1) => {
    if (at < 0 || at >= duration) return;
    const [l, rr] = pan(mono, panTo);
    addInto(L, l, Math.round(at * SR), g);
    addInto(R, rr, Math.round(at * SR), g);
  };
  // Baroque whimsical storybook cycle in G major: G -> D/F# -> Em -> B7 -> C -> G -> D7 -> G
  const prog = [
    { bass: 43, tri: [59, 62, 67], bell: [79, 83, 86, 83] },
    { bass: 42, tri: [57, 62, 66], bell: [81, 86, 81, 78] },
    { bass: 40, tri: [59, 64, 67], bell: [79, 83, 88, 83] },
    { bass: 47, tri: [59, 63, 66], bell: [83, 87, 90, 87] },
    { bass: 48, tri: [60, 64, 67], bell: [84, 88, 91, 88] },
    { bass: 43, tri: [59, 62, 67], bell: [83, 79, 86, 83] },
    { bass: 50, tri: [57, 60, 66], bell: [81, 84, 86, 81] },
    { bass: 43, tri: [59, 62, 67], bell: [79, 83, 86, 91] },
  ];
  const totalBeats = Math.floor(duration / beat);
  for (let b = 0; b <= totalBeats; b++) {
    const at = b * beat;
    if (at >= duration - 0.25) break;
    const barIdx = Math.floor(b / bpb);
    const pos = b % bpb;
    const ch = prog[barIdx % prog.length];
    const quiet = speaking(at);
    const q = quiet ? 0.65 : 1;
    // Crisp dry staccato pizzicato bass on 1 & 3, triad chord pluck on 2 & 4
    if (pos === 0 || pos === 2) {
      place(pizzicato(hz(pos === 0 ? ch.bass : ch.bass + 7), beat * 0.7, 0.8 * q, seed + b * 3), at, -0.15, 0.82);
    } else {
      for (const m of ch.tri) place(pizzicato(hz(m), beat * 0.55, 0.52 * q, seed + b * 5 + m), at, 0.2, 0.62);
    }
    // Toy snare march tap on beats 2 & 4 (+ crisp 8th pickup)
    if (pos === 1 || pos === 3) place(rimshot(0.45 * q, seed + b * 7), at, -0.3, 0.45);
    if (pos === 3) place(rimshot(0.32 * q, seed + b * 7 + 1), at + beat * 0.5, -0.25, 0.35);
    // Sparkling glockenspiel storybook melody
    const gMidi = ch.bell[pos % ch.bell.length];
    if (!quiet || pos % 2 === 0) {
      place(glockenspiel(hz(gMidi), beat * 1.1, 0.48 * q), at, 0.32, 0.62);
    }
  }
  // Very dry theatrical stage room
  const { left, right } = finishScore(L, R, duration, { room: 0.28, damp: 0.65, wet: 0.12, fadeIn: 0.06, fadeOut: 0.9 });
  return { left, right, mood, world: 'chamber-whimsy', plan: [{ section: 'chamber', from: 0, to: duration, lead: 'pizzicato & glockenspiel' }] };
}

function composeJazzNoir(timeline, { mood, seed }) {
  const duration = timeline.duration;
  const n = Math.round((duration + 0.5) * SR);
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  const beat = 60 / 74; // Smoky slow midnight noir jazz
  const bpb = 4;
  const lines = timeline.lines ?? [];
  const speaking = (t) => lines.some((l) => t >= l.start - 0.1 && t < l.end + 0.2);
  const place = (mono, at, panTo, g = 1) => {
    if (at < 0 || at >= duration) return;
    const [l, rr] = pan(mono, panTo);
    addInto(L, l, Math.round(at * SR), g);
    addInto(R, rr, Math.round(at * SR), g);
  };
  // C minor noir walking bass + smoky vibraphone minor-9th voicings
  const walk = [
    [36, 39, 41, 42], // Cm9 walk up to F
    [41, 44, 43, 41], // Fm9 walk
    [38, 41, 44, 43], // Dm7b5 -> G7
    [43, 41, 39, 38], // G7alt back to C
  ];
  const vibs = [
    [60, 63, 67, 70, 74], // Cm9
    [60, 63, 65, 68, 72], // Fm9
    [60, 62, 65, 68],     // Dm7b5
    [59, 63, 65, 68],     // G7b9
  ];
  const totalBeats = Math.floor(duration / beat);
  for (let b = 0; b <= totalBeats; b++) {
    const at = b * beat;
    if (at >= duration - 0.4) break;
    const barIdx = Math.floor(b / bpb);
    const pos = b % bpb;
    const quiet = speaking(at);
    const q = quiet ? 0.7 : 1;
    // Walking upright double bass on every quarter beat
    const bMidi = walk[barIdx % walk.length][pos];
    place(uprightBass(hz(bMidi), beat * 1.15, (pos === 0 ? 0.85 : 0.72) * q, seed + b * 5), at, -0.18, 0.85);
    // Swung brushed ride cymbal ("spang-a-lang", triplet swing at 0.66 beat)
    place(brushRide(0.55 * q, seed + b * 7, { accent: pos === 1 || pos === 3 }), at, 0.35, 0.55);
    if (pos === 1 || pos === 3) {
      place(brushRide(0.42 * q, seed + b * 7 + 1), at + beat * 0.66, 0.35, 0.48);
    }
    // Smoky tremolo vibraphone minor-9th chord rolled gently on beat 1 (and sparse accent on beat 3.66)
    if (pos === 0) {
      const chord = vibs[barIdx % vibs.length];
      chord.forEach((m, idx) => {
        place(vibraphone(hz(m), beat * 3.2, 0.34 * q), at + idx * 0.035, 0.12 + idx * 0.05, 0.58);
      });
    } else if (pos === 2 && !quiet) {
      const top = vibs[barIdx % vibs.length].at(-1);
      place(vibraphone(hz(top), beat * 1.8, 0.36), at + beat * 0.66, 0.25, 0.52);
    }
  }
  const { left, right } = finishScore(L, R, duration, { room: 0.74, damp: 0.42, wet: 0.32, fadeIn: 0.7, fadeOut: 2.2 });
  return { left, right, mood, world: 'jazz-noir', plan: [{ section: 'noir-jazz', from: 0, to: duration, lead: 'upright bass & vibraphone' }] };
}

function composeDocPulse(timeline, { mood, seed }) {
  const duration = timeline.duration;
  const n = Math.round((duration + 0.5) * SR);
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  const beat = 60 / 98;
  const bpb = 4;
  const lines = timeline.lines ?? [];
  const speaking = (t) => lines.some((l) => t >= l.start - 0.1 && t < l.end + 0.2);
  const place = (mono, at, panTo, g = 1) => {
    if (at < 0 || at >= duration) return;
    const [l, rr] = pan(mono, panTo);
    addInto(L, l, Math.round(at * SR), g);
    addInto(R, rr, Math.round(at * SR), g);
  };
  const prog = [
    { bass: 40, ost: [52, 59, 64, 59] }, // Em
    { bass: 36, ost: [48, 55, 64, 55] }, // Cmaj7
    { bass: 45, ost: [52, 57, 64, 57] }, // Am
    { bass: 47, ost: [54, 59, 64, 59] }, // Bsus4
  ];
  const totalHalf = Math.floor(duration / (beat * 0.5));
  for (let h = 0; h <= totalHalf; h++) {
    const at = h * (beat * 0.5);
    if (at >= duration - 0.5) break;
    const barIdx = Math.floor(h / (bpb * 2));
    const step = h % (bpb * 2);
    const ch = prog[barIdx % prog.length];
    const quiet = speaking(at);
    const q = quiet ? 0.6 : 1;
    // Steady muted piano eighth-note investigative pulse
    const pMidi = ch.ost[step % ch.ost.length];
    place(feltPiano(hz(pMidi), beat * 0.9, (step % 2 === 0 ? 0.44 : 0.3) * q, seed + h * 3, { muted: true }), at, step % 2 === 0 ? -0.2 : 0.2, 0.58);
    // Solemn sustained cello pedal at each bar start
    if (step === 0) {
      place(bowedString(hz(ch.bass), Math.min(beat * 4.2, duration - at), 0.46 * q, seed + barIdx * 11), at, 0, 0.65);
    }
  }
  const { left, right } = finishScore(L, R, duration, { room: 0.78, damp: 0.44, wet: 0.28, fadeIn: 0.9, fadeOut: 2.2 });
  return { left, right, mood, world: 'doc-pulse', plan: [{ section: 'doc-pulse', from: 0, to: duration, lead: 'muted piano & cello' }] };
}

/** Deep cinematic sub-drop boom for an anthem's silent release frame. */
function cinemaBoom(velocity, seed) {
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
function concertSnare(velocity, seed) {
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
function bronzeGong(f, seconds, velocity, seed) {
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

/** Accelerating 5-act match-cut anthem powered by real CC0 concert-hall samples (with DSP fallback). */
function composeAnthem(timeline, { mood, seed }) {
  const duration = timeline.duration;
  const n = Math.round((duration + 0.5) * SR);
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  const grid = gridOf(timeline);
  const bpm = grid ? grid.bpm : 115.2;
  const beat = 60 / bpm;
  const place = (mono, at, panTo, g = 1) => {
    if (at < -0.01 || at >= duration) return;
    const [l, rr] = pan(mono, panTo);
    const s = Math.max(0, Math.round(at * SR));
    addInto(L, l, s, g);
    addInto(R, rr, s, g);
  };
  const placeStereo = (pair, at, g = 1) => {
    if (!pair || at < -0.01 || at >= duration) return;
    const s = Math.max(0, Math.round(at * SR));
    addInto(L, pair[0], s, g);
    addInto(R, pair[1], s, g);
  };
  const phaseMark = (name, fallback) => {
    const m = (timeline.marks ?? []).find((x) => x.kind === 'phase' && x.name === name);
    return m ? m.start : fallback;
  };
  const act2 = Math.min(duration * 0.25, phaseMark('act2', Math.min(beat * 4, duration * 0.1)));
  const act3 = Math.min(duration * 0.5, phaseMark('act3', Math.max(act2 + beat * 2, duration * 0.26)));
  const climax = Math.min(duration * 0.78, phaseMark('climax', Math.max(act3 + beat * 4, duration * 0.65)));
  const release = Math.min(duration - 0.5, phaseMark('release', Math.max(climax + beat * 2, duration * 0.825)));

  // Act I: Real concert cello section + resonant harp fifths breathing out of stillness
  if (act2 > 0.2) {
    const openDur = Math.min(act2 + beat * 2.5, duration);
    const cellos = sampleChord('cello', [38, 45], openDur, 0.52, { attack: 0.45, release: 0.7 });
    if (cellos) placeStereo(cellos, 0, 0.95);
    else {
      const [dl, dr] = warmPad([50, 57, 62, 66], openDur, 0.32);
      addInto(L, dl, 0);
      addInto(R, dr, 0);
    }
    const h1 = sampleNote('harp', 62, Math.min(2.8, duration), 0.48, { attack: 0.004, release: 0.4, panBias: -0.22 });
    if (h1) placeStereo(h1, 0.06, 0.9);
    else place(feltPiano(hz(62), Math.min(2.6, duration), 0.42, seed + 1), 0.05, -0.2, 0.55);
    if (act2 > beat * 2) {
      const h2 = sampleNote('harp', 69, Math.min(2.6, duration - beat * 2), 0.42, { attack: 0.004, release: 0.4, panBias: 0.24 });
      if (h2) placeStereo(h2, beat * 2, 0.85);
      else place(feltPiano(hz(69), Math.min(2.4, duration - beat * 2), 0.36, seed + 2), beat * 2, 0.24, 0.48);
    }
  }

  // Rising concert string harmonies from Act II through Climax (Dmaj9 -> Bm7 -> Gmaj7 -> Asus4)
  const chords = [
    { bass: 38, cello: [38, 45], violin: [50, 54, 57], top: 62 },
    { bass: 35, cello: [35, 42], violin: [47, 50, 54], top: 64 },
    { bass: 43, cello: [43, 47], violin: [50, 55, 59], top: 66 },
    { bass: 45, cello: [45, 50], violin: [52, 57, 61], top: 69 },
  ];
  const barLen = beat * 4;
  let bi = 0;
  for (let tBar = act2; tBar < release - 0.1; tBar += barLen) {
    const ch = chords[bi % chords.length];
    const segLen = Math.min(barLen * 1.12, release - tBar + 0.12);
    const inClimax = tBar >= climax - 0.05;
    const inAct3 = tBar >= act3 - 0.05;
    const energy = inClimax ? 0.88 : inAct3 ? 0.64 : 0.42;
    const celloBed = sampleChord('cello', ch.cello, Math.max(0.6, segLen), energy * 0.72, { attack: 0.28, release: 0.45 });
    const violinBed = inAct3 ? sampleChord('violin', ch.violin, Math.max(0.6, segLen), energy * 0.68, { attack: 0.24, release: 0.42 }) : null;
    if (celloBed) {
      placeStereo(celloBed, tBar, 0.92);
      if (violinBed) placeStereo(violinBed, tBar, inClimax ? 0.95 : 0.78);
    } else {
      const [pl, pr] = warmPad(ch.violin.map((m) => m + 12), Math.max(0.6, segLen), energy * 0.65);
      addInto(L, pl, Math.round(tBar * SR));
      addInto(R, pr, Math.round(tBar * SR));
      place(bowedString(hz(ch.bass + 12), Math.max(0.5, segLen * 0.96), energy * 0.55, seed + bi * 13), tBar, -0.18, 0.62);
    }
    if (inClimax) {
      // Soaring octave violin sustain in climax
      const highVln = sampleNote('violin', ch.top, Math.max(0.6, segLen), 0.55, { attack: 0.18, release: 0.35, panBias: 0.15 });
      if (highVln) placeStereo(highVln, tBar, 0.88);
    }
    bi++;
  }

  // Act II (2-beat hits): Real concert bass drum + wooden claves + upright piano fifths
  let k2 = 0;
  for (let at = act2; at < act3 - 0.04; at += beat * 2) {
    const vel = 0.72 + k2 * 0.05;
    const bd = sampleHit(k2 % 2 === 0 ? 'bassdrum-1' : 'bassdrum-2', { velocity: vel, maxSeconds: 1.6 });
    const cl = sampleHit(k2 % 2 === 0 ? 'claves-1' : 'claves-2', { velocity: 0.48, panBias: k2 % 2 === 0 ? -0.22 : 0.22 });
    const pn = sampleNote('piano', k2 % 2 === 0 ? 62 : 66, beat * 2.4, 0.46, { attack: 0.004, release: 0.4, panBias: k2 % 2 === 0 ? -0.25 : 0.25 });
    if (bd) placeStereo(bd, at, 0.92);
    else place(taiko(vel, seed + 100 + k2), at, 0, 0.72);
    if (cl) placeStereo(cl, at, 0.72);
    else place(rimshot(0.42, seed + 120 + k2), at, k2 % 2 === 0 ? -0.18 : 0.18, 0.42);
    if (pn) placeStereo(pn, at, 0.75);
    else place(feltPiano(hz(k2 % 2 === 0 ? 74 : 76), beat * 2.2, 0.38, seed + 140 + k2), at, k2 % 2 === 0 ? -0.3 : 0.3, 0.5);
    k2++;
  }

  // Act III (1-beat drive): Real concert bass drum + claves + tambourine shimmer + harp accents on every beat
  let k3 = 0;
  for (let at = act3; at < climax - 0.04; at += beat) {
    const progress = (at - act3) / Math.max(0.5, climax - act3);
    const v = 0.68 + 0.26 * progress;
    const down = k3 % 4 === 0;
    const bd = sampleHit(down ? 'bassdrum-1' : 'bassdrum-2', { velocity: down ? v : v * 0.76, rate: down ? 1 : 1.05, maxSeconds: 1.3 });
    const cl = sampleHit(k3 % 2 === 0 ? 'claves-1' : 'claves-2', { velocity: 0.44 + 0.2 * progress, panBias: k3 % 2 === 0 ? -0.24 : 0.24 });
    if (bd) placeStereo(bd, at, down ? 0.96 : 0.8);
    else place(taiko(down ? v : v * 0.78, seed + 200 + k3), at, 0, down ? 0.85 : 0.68);
    if (cl) placeStereo(cl, at, 0.78);
    else place(rimshot(0.45 + 0.2 * progress, seed + 250 + k3), at, k3 % 2 === 0 ? -0.22 : 0.22, 0.52);

    // Subtle organic tambourine shimmer on off-beats
    if (at + beat * 0.5 < climax - 0.04) {
      const tb = sampleHit('tambourine', { velocity: 0.26 + 0.18 * progress, maxSeconds: 0.3, panBias: 0.3 });
      if (tb) placeStereo(tb, at + beat * 0.5, 0.65);
      else place(hihat(0.22 + 0.18 * progress, seed + 300 + k3), at + beat * 0.5, 0.26, 0.38);
    }
    // Warm sub foundation & crystalline piano/harp punctuation on strong beats
    const ch = chords[Math.floor(k3 / 4) % chords.length];
    if (down || k3 % 4 === 2) {
      place(synthBass(hz(ch.bass), beat * 1.5, 0.34 + 0.14 * progress), at, 0, 0.55);
      const hp = sampleNote('harp', ch.top + (down ? 0 : 7), beat * 2.2, 0.38 + 0.12 * progress, { attack: 0.004, release: 0.35, panBias: down ? -0.28 : 0.28 });
      if (hp) placeStereo(hp, at, 0.72);
    }
    k3++;
  }

  // Act IV (half-beat double-time climax roll): Real concert snare & bass drum crescendo climbing to peak
  let k4 = 0;
  for (let at = climax; at < release - 0.04; at += beat * 0.5) {
    const progress = (at - climax) / Math.max(0.4, release - climax);
    const v = 0.58 + 0.42 * progress;
    const panSide = k4 % 2 === 0 ? -0.26 : 0.26;
    const sn = sampleHit(k4 % 2 === 0 ? 'snare-1' : 'snare-2', { velocity: v * 0.92, rate: 0.98 + (k4 % 3) * 0.015, maxSeconds: 0.45, panBias: panSide });
    if (sn) placeStereo(sn, at, 0.92);
    else place(concertSnare(v * 0.88, seed + 400 + k4), at, panSide, 0.74);

    if (k4 % 2 === 0 || progress > 0.5) {
      const bd = sampleHit(k4 % 2 === 0 ? 'bassdrum-1' : 'bassdrum-2', { velocity: v * (k4 % 2 === 0 ? 1.0 : 0.74), maxSeconds: 1.0, panBias: panSide * 0.25 });
      if (bd) placeStereo(bd, at, 0.98);
      else place(taiko(v * (k4 % 2 === 0 ? 0.96 : 0.72), seed + 450 + k4), at, panSide * 0.4, 0.88);
    }
    if (k4 % 4 === 0) {
      place(synthBass(hz(38 + (k4 >= 8 ? 7 : 0)), beat * 1.8, 0.48 + 0.18 * progress), at, 0, 0.65);
    }
    k4++;
  }

  // Accelerating 4s cinema tension riser climbing cleanly into the release drop
  if (release > act3 + 1.0) {
    const riserLen = Math.min(4.0, release - act3);
    const riser = sampleFx('cine-riser-4s', { velocity: 0.48, rate: 4.0 / riserLen, maxSeconds: riserLen, attack: 0.15, release: 0.03 });
    if (riser) placeStereo(riser, release - riserLen, 0.78);
  }

  // Act V: Clean silent release — deep cinema sub-drop, concert gong bloom, crystalline chime & open piano
  const tailLen = Math.max(0.8, duration - release);
  const subDrop = sampleFx('cine-sub-drop', { velocity: 0.92, maxSeconds: Math.min(2.8, tailLen) });
  if (subDrop) placeStereo(subDrop, release, 0.88);
  else {
    const relDrum = sampleHit('bassdrum-1', { velocity: 0.95, rate: 0.92, maxSeconds: Math.min(2.2, tailLen) });
    if (relDrum) placeStereo(relDrum, release, 0.95);
    place(cinemaBoom(0.55, seed + 900), release, 0, 0.65);
  }

  const gongSwell = sampleFx('cine-gong-swell', { velocity: 0.72, maxSeconds: Math.min(tailLen, 4.4) });
  if (gongSwell) placeStereo(gongSwell, release, 0.82);
  else {
    const relGong = sampleHit('gong', { velocity: 0.78, maxSeconds: Math.min(tailLen, 4.4) });
    if (relGong) placeStereo(relGong, release, 0.85);
    else place(bronzeGong(hz(62), Math.min(tailLen, 4.2), 0.78, seed + 901), release, 0.05, 0.8);
  }

  // Delicate crystalline bell harmonic shimmer (D6 glockenspiel + warm upright piano + harp echo)
  const chime1 = sampleNote('glock', 86, Math.min(tailLen, 3.4), 0.52, { attack: 0.002, release: 0.8, panBias: -0.14 });
  if (chime1) placeStereo(chime1, release + 0.03, 0.78);
  const relPiano = sampleChord('piano', [50, 62, 69, 74, 78], Math.min(tailLen, 4.1), 0.74, { attack: 0.012, release: 1.2 });
  if (relPiano) placeStereo(relPiano, release + 0.04, 0.92);
  else place(feltPiano(hz(81), Math.min(tailLen, 3.6), 0.44, seed + 902), release + 0.04, -0.25, 0.55);
  if (tailLen > 1.8) {
    const echoHarp = sampleNote('harp', 74, Math.min(tailLen - 1.2, 2.8), 0.44, { attack: 0.004, release: 0.9, panBias: 0.22 });
    if (echoHarp) placeStereo(echoHarp, release + 1.35, 0.78);
  }

  const relStrings = sampleChord('violin', [50, 54, 57, 62], Math.min(tailLen, 4.1), 0.62, { attack: 0.35, release: 1.4 });
  if (relStrings) placeStereo(relStrings, release + 0.12, 0.88);
  else {
    const [rl, rr] = warmPad([50, 57, 62, 66, 69, 76], Math.min(tailLen, 4.2), 0.42);
    addInto(L, rl, Math.round(release * SR));
    addInto(R, rr, Math.round(release * SR));
  }

  const plan = [
    { section: 'open', from: 0, to: act2, lead: 'concert cello & harp' },
    { section: 'awaken', from: act2, to: act3, lead: '2-beat bass drum, claves & piano' },
    { section: 'drive', from: act3, to: climax, lead: '1-beat orchestral strings & percussion' },
    { section: 'climax', from: climax, to: release, lead: 'half-beat concert snare, bass drum & riser crescendo' },
    { section: 'release', from: release, to: duration, lead: 'cinema sub-drop, concert gong, crystalline chime & open piano' },
  ];
  const { left, right } = finishScore(L, R, duration, { room: 0.68, damp: 0.38, wet: 0.2, fadeIn: 0.12, fadeOut: 1.35 });
  return { left, right, mood, world: 'anthem', plan };
}

/**
 * Airy, uplifting, zero-fatigue acoustic chamber-fintech pulse powered by real CC0 concert samples:
 * crisp upright piano melody, light wooden claves & tambourine clockwork, breathing acoustic cello,
 * soaring upper-register violins in Act II's climax, and crystalline glockenspiel milestone accents.
 * Zero continuous sine bass drones, zero muddy synth pads, zero hypnotic ping-pong loops.
 */
function composeChronoPulse(timeline, { mood, seed }) {
  const duration = timeline.duration;
  const n = Math.round((duration + 0.5) * SR);
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  const grid = gridOf(timeline);
  const bpm = grid ? grid.bpm : 108;
  const beat = 60 / bpm;
  const bpb = grid?.beatsPerBar ?? 4;
  const lines = timeline.lines ?? [];
  const speaking = (t) => lines.some((l) => t >= l.start - 0.1 && t < l.end + 0.2);

  const place = (mono, at, panTo, g = 1) => {
    if (at < -0.01 || at >= duration) return;
    const [l, rr] = pan(mono, panTo);
    addInto(L, l, Math.max(0, Math.round(at * SR)), g);
    addInto(R, rr, Math.max(0, Math.round(at * SR)), g);
  };
  const placeStereo = (pair, at, g = 1) => {
    if (!pair || at < -0.01 || at >= duration) return;
    const s = Math.max(0, Math.round(at * SR));
    addInto(L, pair[0], s, g);
    addInto(R, pair[1], s, g);
  };

  // Bright, uplifting neoclassical progression in C Major: Cmaj9 -> G6/B -> Am9 -> Fmaj7
  const prog = [
    { cello: 48, chord: [60, 64, 67, 74], mel: [76, null, 74, 72, null, 74, 79, null] },
    { cello: 47, chord: [59, 62, 67, 71], mel: [74, null, 71, 67, null, 71, 74, null] },
    { cello: 45, chord: [57, 60, 64, 71], mel: [72, null, 76, 74, null, 72, 69, null] },
    { cello: 41, chord: [53, 57, 60, 67], mel: [69, null, 72, 74, null, 76, 72, null] },
  ];

  // Cleanly split the musical arc around portal marks (Hook -> Main Race -> Closing Recap)
  const portalMarks = (timeline.marks ?? []).filter((m) => m.kind === 'portal').sort((a, b) => a.start - b.start);
  const stepMarks = (timeline.marks ?? []).filter((m) => m.kind === 'step');
  const startPulse = portalMarks[0] ? portalMarks[0].start : Math.min(duration * 0.12, beat * 4);
  const recapStart = portalMarks.length >= 2 ? portalMarks[portalMarks.length - 1].start : duration * 0.82;
  const raceMid = startPulse + (recapStart - startPulse) * 0.45;

  const barLen = beat * bpb;
  const totalHalf = Math.floor(duration / (beat * 0.5));
  for (let h = 0; h <= totalHalf; h++) {
    const at = h * (beat * 0.5);
    if (at >= duration - 0.45) break;
    const barIdx = Math.floor(h / (bpb * 2));
    const step = h % (bpb * 2); // 0..7 eighth-note grid
    const ch = prog[barIdx % prog.length];
    const inIntro = at < startPulse - 0.05;
    const inRecap = at >= recapStart - 0.05;
    const inClimax = !inIntro && !inRecap && at >= raceMid;
    const quiet = speaking(at);
    const q = quiet ? 0.55 : 1;

    // 1. Open, breathable acoustic Piano chord on bar downbeat (with gentle syncopated lift on beat 3.5 in race)
    if (step === 0) {
      const chDur = Math.min(inRecap ? barLen * 1.1 : barLen * 0.72, duration - at);
      const pnCh = sampleChord('piano', ch.chord, Math.max(0.45, chDur), (inIntro ? 0.36 : inRecap ? 0.42 : 0.46) * q, { attack: 0.008, release: 0.45 });
      if (pnCh) placeStereo(pnCh, at, 0.78);
      else place(feltPiano(hz(ch.chord[0]), chDur, 0.36 * q, seed + barIdx), at, -0.12, 0.65);

      // Organic short breathing acoustic Cello root (decays in 1.3s — never drones!)
      if (!inIntro) {
        const celDur = Math.min(inRecap ? barLen * 0.9 : beat * 2.1, duration - at);
        const cel = sampleNote('cello', ch.cello, Math.max(0.4, celDur), (inClimax ? 0.44 : 0.34) * q, { attack: 0.04, release: 0.48, panBias: -0.06 });
        if (cel) placeStereo(cel, at, 0.66);
      }

      // Soaring airy upper Violin harmony enters gracefully in the second half of the race + recap
      if (inClimax || inRecap) {
        const vDur = Math.min(barLen * 1.02, duration - at);
        const vNotes = inRecap ? [ch.chord[1], ch.chord[2]] : [ch.chord[2], ch.chord[3]];
        const vln = sampleChord('violin', vNotes, Math.max(0.5, vDur), (inRecap ? 0.26 : 0.34) * q, { attack: 0.32, release: 0.55 });
        if (vln) placeStereo(vln, at, 0.62);
      }
    }

    // 2. Human-phrased Piano & Harp melody with real musical rests (no robotic 8th-note monotony)
    const melNote = ch.mel[step];
    if (melNote != null) {
      const noteDur = Math.min(beat * (inRecap ? 2.0 : 1.35), duration - at);
      const panPos = step < 4 ? -0.16 : 0.16;
      if (inIntro) {
        if (step === 0 || step === 3 || step === 6) {
          const hp = sampleNote('harp', melNote, Math.max(0.35, noteDur), 0.36 * q, { attack: 0.004, release: 0.35, panBias: panPos });
          if (hp) placeStereo(hp, at, 0.72);
        }
      } else if (inRecap) {
        if (step === 0 || step === 2 || step === 5) {
          const hp = sampleNote('harp', melNote, Math.max(0.45, noteDur * 1.2), 0.38 * q, { attack: 0.004, release: 0.48, panBias: panPos });
          if (hp) placeStereo(hp, at, 0.72);
        }
      } else {
        const vel = (step === 0 ? 0.5 : step === 6 ? 0.44 : 0.36) * q;
        const pn = sampleNote('piano', melNote, Math.max(0.35, noteDur), vel, { attack: 0.005, release: 0.28, panBias: panPos });
        if (pn) placeStereo(pn, at, 0.76);
        else place(feltPiano(hz(melNote), noteDur, vel * 0.8, seed + h), at, panPos, 0.65);
        // Subtle harp shimmer doubling on beat 1 & 4 during climax
        if (inClimax && (step === 0 || step === 6)) {
          const hp = sampleNote('harp', melNote, Math.max(0.35, beat * 1.4), 0.28 * q, { attack: 0.004, release: 0.3, panBias: -panPos });
          if (hp) placeStereo(hp, at, 0.62);
        }
      }
    }

    // 3. Light, crisp clockwork percussion during Act II ONLY (zero low-end sub-kick mud!)
    if (!inIntro && !inRecap) {
      // Crisp wooden claves on beats 2 & 4 (step 2 and step 6)
      if (step === 2 || step === 6) {
        const cl = sampleHit(step === 2 ? 'claves-1' : 'claves-2', { velocity: (inClimax ? 0.34 : 0.24) * q, panBias: step === 2 ? -0.22 : 0.22 });
        if (cl) placeStereo(cl, at, 0.68);
      }
      // Subtle airy tambourine brush on off-beat 4 (step 5) & during climax step 1
      if (step === 5 || (inClimax && step === 1)) {
        const tb = sampleHit('tambourine', { velocity: (inClimax ? 0.2 : 0.14) * q, panBias: 0.28 });
        if (tb) placeStereo(tb, at, 0.56);
      }
      // Very gentle acoustic concert bass drum pulse on beat 1 only in climax (never booming!)
      if (inClimax && step === 0) {
        const bd = sampleHit(barIdx % 2 === 0 ? 'bassdrum-1' : 'bassdrum-2', { velocity: 0.24 * q });
        if (bd) placeStereo(bd, at, 0.48);
      }
    }
  }

  // Sparkling acoustic Glockenspiel bell notes on milestone marks (crisp high clarity, zero sub pressure)
  const bellScale = [84, 86, 88, 91, 93, 96];
  stepMarks.forEach((m, idx) => {
    const midi = bellScale[idx % bellScale.length];
    const gl = sampleNote('glock', midi, Math.min(1.8, Math.max(0.5, duration - m.start)), 0.38, { attack: 0.002, release: 0.65, panBias: idx % 2 === 0 ? -0.18 : 0.18 });
    if (gl) placeStereo(gl, m.start, 0.68);
  });

  // Gentle open final Cmaj9 concert piano + harp resolution
  const closeAt = Math.max(0, duration - 2.8);
  const finPiano = sampleChord('piano', [60, 64, 67, 71, 74], Math.min(2.7, duration - closeAt), 0.48, { attack: 0.015, release: 1.0 });
  if (finPiano) placeStereo(finPiano, closeAt, 0.72);
  const finHarp = sampleNote('harp', 79, Math.min(2.4, duration - closeAt), 0.34, { attack: 0.004, release: 0.85, panBias: 0.18 });
  if (finHarp) placeStereo(finHarp, closeAt + 0.12, 0.62);

  // Clean high-pass clarity trim (80 Hz) so low-end never clouds headphones or speakers
  const hp = biquad('highpass', 80, 0.707);
  const cleanL = filter(L, hp);
  const cleanR = filter(R, hp);

  const plan = [
    { section: 'hook', from: 0, to: Math.min(duration, startPulse), lead: 'open acoustic piano & harp' },
    { section: 'race', from: Math.min(duration, startPulse), to: Math.min(duration, recapStart), lead: 'bright piano motif, wooden claves, breathing cello & climax violins' },
    { section: 'recap', from: Math.min(duration, recapStart), to: duration, lead: 'open piano, harp & soft violins resolution' },
  ];
  const { left, right } = finishScore(cleanL, cleanR, duration, { room: 0.52, damp: 0.38, wet: 0.16, fadeIn: 0.18, fadeOut: 1.45 });
  return { left, right, mood, world: 'chrono-pulse', plan };
}

// ------------------------------------------------------------------------------------------- main entrypoint

/**
 * Compose a score for a timeline. Pass `world` to select a genre-authentic sound world
 * (`pentatonic`, `stomp`, `groove`, `cinematic`, `anthem`, `waltz-noir`, `chamber-whimsy`, `jazz-noir`, `doc-pulse`, `chrono-pulse`).
 * Defaults to `pentatonic` for full compatibility with classic explainer styles.
 * @param {object} timeline
 * @param {{ mood?: string, world?: string, seed?: number }} [options]
 * @returns {{ left: Float32Array, right: Float32Array, mood: string, world: string, plan: object[] }}
 */
export function compose(timeline, { mood = 'calm', world = 'pentatonic', seed = 1 } = {}) {
  const m = MOODS[mood];
  if (!m) throw new Error(`no mood called '${mood}'; there are ${Object.keys(MOODS).join(', ')}`);
  if (!WORLDS[world]) throw new Error(`no sound world called '${world}'; there are ${Object.keys(WORLDS).join(', ')}`);

  if (world === 'stomp') return composeStomp(timeline, { mood, seed });
  if (world === 'groove') return composeGroove(timeline, { mood, seed });
  if (world === 'cinematic') return composeCinematic(timeline, { mood, seed });
  if (world === 'anthem') return composeAnthem(timeline, { mood, seed });
  if (world === 'waltz-noir') return composeWaltzNoir(timeline, { mood, seed });
  if (world === 'chamber-whimsy') return composeChamberWhimsy(timeline, { mood, seed });
  if (world === 'jazz-noir') return composeJazzNoir(timeline, { mood, seed });
  if (world === 'doc-pulse') return composeDocPulse(timeline, { mood, seed });
  if (world === 'chrono-pulse') return composeChronoPulse(timeline, { mood, seed });

  // Classic Chinese pentatonic composer (ink-wash & hand-drawn explainers)
  const r = rngSeeded(seed, 'score', mood);
  const duration = timeline.duration;
  const n = Math.round((duration + 0.5) * SR);
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  const grid = gridOf(timeline);
  const beat = 60 / (grid ? grid.bpm : m.bpm);
  const bar = beat * (grid?.beatsPerBar ?? 4);
  const onBar = (t) => (grid ? grid.beats[0] + Math.ceil((t - grid.beats[0]) / bar - 1e-6) * bar : t);
  const scale = MODES[m.mode];
  const degree = (d, root) => root + scale[((d % 5) + 5) % 5] + 12 * Math.floor(d / 5);
  const lines = timeline.lines ?? [];
  const speaking = (t) => lines.some((l) => t >= l.start - 0.1 && t < l.end + 0.2);
  const plan = [];
  const place = (mono, at, panTo, g = 1) => {
    const [l, rr] = pan(mono, panTo);
    const s = Math.round(at * SR);
    addInto(L, l, s, g);
    addInto(R, rr, s, g);
  };

  const sections = grid && !lines.length ? gridSections(grid) : sectionsOf(timeline);
  const droneDegrees = [0, 3, 2, 3, 0];
  sections.forEach((sec) => {
    const root = m.root;
    const lead = sec.kind === 'chapter' && sec.index % 2 === 1 && m.second ? m.second : m.lead;
    const answer = lead === m.lead ? m.second : m.lead;
    const droneDeg = sec.kind === 'close' ? 0 : droneDegrees[(sec.kind === 'chapter' ? sec.index + 1 : 0) % droneDegrees.length];
    if (m.drone > 0) {
      const from = Math.max(0, sec.from - 0.6);
      const to = Math.min(duration + 0.4, sec.to + 1.2);
      const [dl, dr] = drone(hz(degree(droneDeg, root) - 12), to - from, m.drone);
      addInto(L, dl, Math.round(from * SR));
      addInto(R, dr, Math.round(from * SR));
    }
    plan.push({ section: sec.kind, from: sec.from, to: sec.to, lead, drone: droneDeg });
    if (sec.kind === 'close') {
      const t0 = grid ? onBar(sec.from) : sec.from + 0.2;
      if (grid) place(drum(1.6, 0.85, seed + 977), t0, 0, 0.9);
      [0, 3, 5].forEach((d, i) => place(pluck(hz(degree(d, root + 12)), 5, 0.75 - i * 0.1, seed + 900 + i), t0 + i * beat * 0.5, -0.2 + i * 0.2, 0.9));
      if (m.bells > 0) place(bell(hz(degree(0, root + 36)), 4, 0.7), t0 + beat * 2, 0.45, 0.8);
      return;
    }
    let t = grid ? onBar(sec.from) : sec.from + (sec.kind === 'open' ? 0.3 : 0.1);
    if (grid) {
      for (const at of grid.beats) {
        if (at < sec.from - 1e-6 || at >= sec.to - 1e-6) continue;
        const down = Math.abs((at - grid.beats[0]) / bar - Math.round((at - grid.beats[0]) / bar)) < 1e-3;
        place(block(down ? 0.8 : 0.5, seed + Math.round(at * 100)), at, 0.3, 0.6);
        if (down) place(drum(0.9, 0.7, seed + Math.round(at * 100) + 1), at, 0, 0.75);
      }
    }
    let d = 5 + Math.floor(r.next() * 3);
    const PATTERNS = [[2, 2], [1, 1, 2], [3, 1], [1.5, 0.5, 2], [4], [2, 1, 1], [1, 1, 1, 1], [0.5, 0.5, 1, 2]];
    let phrase = 0;
    while (t < sec.to - beat) {
      const quiet = speaking(t);
      const density = m.density * (quiet ? 0.55 : 1);
      let beats = 0;
      const notes = [];
      while (beats < 8) {
        const pattern = PATTERNS[Math.floor(r.next() * PATTERNS.length)].filter(() => true);
        for (const len of pattern) {
          if (beats >= 8) break;
          if (r.next() < density || beats === 0) notes.push({ at: beats, len, d });
          const step = [-2, -1, -1, 0, 1, 1, 2][Math.floor(r.next() * 7)];
          d = Math.max(2, Math.min(11, d + step));
          beats += len;
        }
      }
      if (notes.length) {
        const lastNote = notes[notes.length - 1];
        const homes = [0, 3, 5, 8, 10];
        lastNote.d = homes.reduce((best, h) => (Math.abs(h - lastNote.d) < Math.abs(best - lastNote.d) ? h : best), homes[0]);
        lastNote.len = Math.max(lastNote.len, 2);
      }
      for (const note of notes) {
        const at = t + note.at * beat + (r.next() - 0.5) * 0.02;
        if (at >= sec.to) break;
        const midi = degree(note.d, m.root + (lead === 'flute' ? 12 : 0));
        const vel = (0.55 + 0.3 * r.next()) * (note.at === 0 ? 1.1 : 1) * (quiet ? 0.75 : 1);
        if (lead === 'pluck') {
          if (r.next() < 0.18) place(pluck(hz(degree(note.d - 1, m.root)), 1.2, vel * 0.5, seed + phrase * 31 + note.at * 7 + 3), at - 0.07, -0.25, 0.8);
          place(pluck(hz(midi), Math.max(2.5, note.len * beat + 2), vel, seed + phrase * 31 + note.at * 7), at, -0.25);
        } else {
          place(flute(hz(midi), Math.max(0.6, note.len * beat * 0.95), vel * 0.7, seed + phrase * 29 + note.at), at, 0.25, 0.75);
        }
      }
      const restAt = t + 8 * beat;
      if (answer && restAt < sec.to - beat && r.next() < 0.55) {
        const ad = d + [-2, 0, 2][Math.floor(r.next() * 3)];
        const midi = degree(Math.max(2, Math.min(11, ad)), m.root + (answer === 'flute' ? 12 : 0));
        if (answer === 'flute') place(flute(hz(midi), beat * 3, 0.45, seed + phrase * 13), restAt, 0.3, 0.7);
        else place(pluck(hz(midi), 3.5, 0.5, seed + phrase * 13), restAt, -0.3, 0.85);
      }
      if (m.bells > 0 && r.next() < m.bells) place(bell(hz(degree(Math.floor(r.next() * 5), m.root + 36)), 3.5, 0.5), t + beat * 4 * Math.floor(r.next() * 2), 0.45, 0.6);
      if (!grid && m.perc === 'drum') {
        for (let b = 0; b < 12; b += 2) {
          const at = t + b * beat;
          if (at < sec.to) place(drum(1.2, (b % 4 === 0 ? 0.8 : 0.45) * (quiet ? 0.7 : 1), seed + b), at, 0, 0.8);
        }
      }
      if (!grid && m.perc === 'block') {
        for (let b = 0; b < 8; b++) {
          const at = t + b * beat;
          if (at < sec.to && r.next() < 0.6) place(block(b % 2 === 0 ? 0.6 : 0.35, seed + b), at, 0.35, 0.5);
        }
      }
      t += 12 * beat;
      phrase++;
    }
  });

  const [fadeIn, fadeOut] = grid ? [0.05, 1] : [1.2, 3];
  const { left, right } = finishScore(L, R, duration, { room: 0.84, damp: 0.38, wet: 0.34, fadeIn, fadeOut });
  return { left, right, mood, world: 'pentatonic', plan };
}

export { normalizePeak };
