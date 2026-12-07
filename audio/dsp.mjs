// Small, deterministic signal processing for the sound layers: keyed noise, filters, envelopes, a reverb,
// seamless loops and level measures. Everything is mono Float32Array at 48 kHz unless it says otherwise, and
// the same seed always gives the same samples.
import { rngSeeded } from '../engine/runtime/random.js';

export const SR = 48000;
export const dbToGain = (db) => 10 ** (db / 20);
export const gainToDb = (g) => (g <= 0 ? -Infinity : 20 * Math.log10(g));

/** White noise in [-1, 1], named by its keys. */
export function noise(n, seed, ...keys) {
  const r = rngSeeded(seed, 'noise', ...keys);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = r.next() * 2 - 1;
  return out;
}

/** Pink noise (−3 dB an octave), roughly unit RMS × 0.15. */
export function pinkNoise(n, seed, ...keys) {
  const w = noise(n, seed, 'pink', ...keys);
  const out = new Float32Array(n);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;
  for (let i = 0; i < n; i++) {
    const x = w[i];
    b0 = 0.99886 * b0 + x * 0.0555179;
    b1 = 0.99332 * b1 + x * 0.0750759;
    b2 = 0.969 * b2 + x * 0.153852;
    b3 = 0.8665 * b3 + x * 0.3104856;
    b4 = 0.55 * b4 + x * 0.5329522;
    b5 = -0.7616 * b5 - x * 0.016898;
    out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + x * 0.5362) * 0.11;
    b6 = x * 0.115926;
  }
  return out;
}

/** Brown noise (−6 dB an octave). */
export function brownNoise(n, seed, ...keys) {
  const w = noise(n, seed, 'brown', ...keys);
  const out = new Float32Array(n);
  let v = 0;
  for (let i = 0; i < n; i++) {
    v = (v + 0.02 * w[i]) / 1.02;
    out[i] = v * 3.5;
  }
  return out;
}

/**
 * A state-variable filter whose cutoff may change every sample.
 * @param {Float32Array} x
 * @param {'low' | 'high' | 'band' | 'notch'} type
 * @param {number | ((i: number) => number)} cutoff Hz
 * @param {number} [q]
 */
export function svf(x, type, cutoff, q = 0.7) {
  const out = new Float32Array(x.length);
  let low = 0;
  let band = 0;
  const damp = Math.min(2, 1 / q);
  const fixed = typeof cutoff === 'number' ? 2 * Math.sin((Math.PI * Math.min(cutoff, SR / 6)) / SR) : 0;
  for (let i = 0; i < x.length; i++) {
    const f = typeof cutoff === 'number' ? fixed : 2 * Math.sin((Math.PI * Math.min(Math.max(10, cutoff(i)), SR / 6)) / SR);
    // two passes per sample keep the filter stable at higher cutoffs
    for (let k = 0; k < 2; k++) {
      low += f * 0.5 * band;
      const high = x[i] - low - damp * band;
      band += f * 0.5 * high;
      if (k === 1) out[i] = type === 'low' ? low : type === 'high' ? high : type === 'band' ? band : high + low;
    }
  }
  return out;
}

/** Biquad coefficients (RBJ cookbook). */
export function biquad(type, freq, q = 0.707, gainDb = 0) {
  const w = (2 * Math.PI * freq) / SR;
  const cos = Math.cos(w);
  const alpha = Math.sin(w) / (2 * q);
  const A = 10 ** (gainDb / 40);
  let b0;
  let b1;
  let b2;
  let a0;
  let a1;
  let a2;
  switch (type) {
    case 'lowpass': [b0, b1, b2, a0, a1, a2] = [(1 - cos) / 2, 1 - cos, (1 - cos) / 2, 1 + alpha, -2 * cos, 1 - alpha]; break;
    case 'highpass': [b0, b1, b2, a0, a1, a2] = [(1 + cos) / 2, -(1 + cos), (1 + cos) / 2, 1 + alpha, -2 * cos, 1 - alpha]; break;
    case 'bandpass': [b0, b1, b2, a0, a1, a2] = [alpha, 0, -alpha, 1 + alpha, -2 * cos, 1 - alpha]; break;
    case 'peaking': [b0, b1, b2, a0, a1, a2] = [1 + alpha * A, -2 * cos, 1 - alpha * A, 1 + alpha / A, -2 * cos, 1 - alpha / A]; break;
    case 'lowshelf': {
      const s = 2 * Math.sqrt(A) * alpha;
      [b0, b1, b2, a0, a1, a2] = [A * (A + 1 - (A - 1) * cos + s), 2 * A * (A - 1 - (A + 1) * cos), A * (A + 1 - (A - 1) * cos - s), A + 1 + (A - 1) * cos + s, -2 * (A - 1 + (A + 1) * cos), A + 1 + (A - 1) * cos - s];
      break;
    }
    default: throw new Error(`unknown biquad ${type}`);
  }
  return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0 };
}

/** Run a biquad over x (a new array). */
export function filter(x, c) {
  const out = new Float32Array(x.length);
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const y = c.b0 * x[i] + c.b1 * x1 + c.b2 * x2 - c.a1 * y1 - c.a2 * y2;
    x2 = x1;
    x1 = x[i];
    y2 = y1;
    y1 = y;
    out[i] = y;
  }
  return out;
}

/** An envelope from [time s, value] points, linear between them, held after the last. */
export function envelope(n, points) {
  const out = new Float32Array(n);
  let k = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    while (k < points.length - 2 && t > points[k + 1][0]) k++;
    const [t0, v0] = points[k];
    const [t1, v1] = points[Math.min(k + 1, points.length - 1)];
    out[i] = t <= t0 ? v0 : t >= t1 ? v1 : v0 + ((v1 - v0) * (t - t0)) / (t1 - t0);
  }
  return out;
}

/** Multiply in place. */
export function multiply(x, env) {
  for (let i = 0; i < x.length; i++) x[i] *= env[i];
  return x;
}

/** An exponential decay with time constant tau seconds. */
export const decay = (n, tau, attack = 0.002) => {
  const out = new Float32Array(n);
  const a = Math.max(1, Math.round(attack * SR));
  for (let i = 0; i < n; i++) out[i] = (i < a ? i / a : 1) * Math.exp(-i / (tau * SR));
  return out;
};

export function rms(x, from = 0, to = x.length) {
  let s = 0;
  for (let i = from; i < to; i++) s += x[i] * x[i];
  return Math.sqrt(s / Math.max(1, to - from));
}

export function peak(x) {
  let p = 0;
  for (let i = 0; i < x.length; i++) p = Math.max(p, Math.abs(x[i]));
  return p;
}

/** Scale to a peak level in dBFS (in place). */
export function normalizePeak(x, dbfs = -6) {
  const p = peak(x);
  if (p > 0) {
    const g = dbToGain(dbfs) / p;
    for (let i = 0; i < x.length; i++) x[i] *= g;
  }
  return x;
}

/** Scale to an RMS level in dBFS (in place). */
export function normalizeRms(x, dbfs) {
  const r = rms(x);
  if (r > 0) {
    const g = dbToGain(dbfs) / r;
    for (let i = 0; i < x.length; i++) x[i] *= g;
  }
  return x;
}

/** When a sound is loudest: the centre of its loudest 5 ms window, in seconds. */
export function peakTime(x, win = 0.005) {
  const w = Math.max(1, Math.round(win * SR));
  let best = 0;
  let at = 0;
  let sum = 0;
  for (let i = 0; i < x.length; i++) {
    sum += x[i] * x[i];
    if (i >= w) sum -= x[i - w] * x[i - w];
    if (i >= w - 1 && sum > best) {
      best = sum;
      at = i - w / 2;
    }
  }
  return at / SR;
}

/** When a sound starts: the first moment its level comes within `rel` (by default −20 dB) of its loudest sample. */
export function onsetTime(x, rel = 0.1) {
  let max = 0;
  for (let i = 0; i < x.length; i++) max = Math.max(max, Math.abs(x[i]));
  if (max === 0) return 0;
  const level = max * rel;
  for (let i = 0; i < x.length; i++) if (Math.abs(x[i]) >= level) return i / SR;
  return 0;
}

/**
 * Make a sound loop without a click: its last `fade` seconds are crossfaded (equal power) into its start, and
 * the result is that much shorter.
 */
export function loopify(x, fade = 0.5) {
  const f = Math.round(fade * SR);
  const n = x.length - f;
  const out = x.slice(0, n);
  for (let i = 0; i < f; i++) {
    const k = i / f;
    out[i] = x[n + i] * Math.cos((k * Math.PI) / 2) + x[i] * Math.sin((k * Math.PI) / 2);
  }
  return out;
}

/** Add src into dst at sample `at`, scaled. */
export function addInto(dst, src, at, g = 1) {
  const start = Math.max(0, at);
  const from = start - at;
  const n = Math.min(src.length - from, dst.length - start);
  for (let i = 0; i < n; i++) dst[start + i] += src[from + i] * g;
}

// ------------------------------------------------------------------------------------------- reverb

function comb(size, feedback, damp) {
  const buf = new Float32Array(size);
  let i = 0;
  let store = 0;
  return (x) => {
    const y = buf[i];
    store = y * (1 - damp) + store * damp;
    buf[i] = x + store * feedback;
    i = (i + 1) % size;
    return y;
  };
}
function allpass(size) {
  const buf = new Float32Array(size);
  let i = 0;
  return (x) => {
    const b = buf[i];
    const y = -x + b;
    buf[i] = x + b * 0.5;
    i = (i + 1) % size;
    return y;
  };
}

/**
 * A stereo room (a Freeverb-like network of combs and all-passes). Returns new arrays.
 * @param {Float32Array} left
 * @param {Float32Array} right
 * @param {{ room?: number, damp?: number, wet?: number, dry?: number, width?: number, tail?: number }} [o]
 */
export function reverb(left, right, { room = 0.8, damp = 0.4, wet = 0.3, dry = 1, width = 1, tail = 2 } = {}) {
  const n = left.length + Math.round(tail * SR);
  const scale = SR / 44100;
  const combs = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617].map((s) => Math.round(s * scale));
  const alls = [556, 441, 341, 225].map((s) => Math.round(s * scale));
  const feedback = 0.7 + 0.28 * room;
  const make = (spread) => ({
    combs: combs.map((s) => comb(s + spread, feedback, damp)),
    alls: alls.map((s) => allpass(s + spread)),
  });
  const L = make(0);
  const R = make(Math.round(23 * scale));
  const outL = new Float32Array(n);
  const outR = new Float32Array(n);
  const wet1 = wet * (width / 2 + 0.5);
  const wet2 = wet * ((1 - width) / 2);
  for (let i = 0; i < n; i++) {
    const xl = i < left.length ? left[i] : 0;
    const xr = i < right.length ? right[i] : 0;
    const input = (xl + xr) * 0.015;
    let l = 0;
    let r = 0;
    for (const c of L.combs) l += c(input);
    for (const c of R.combs) r += c(input);
    for (const a of L.alls) l = a(l);
    for (const a of R.alls) r = a(r);
    outL[i] = l * wet1 + r * wet2 + xl * dry;
    outR[i] = r * wet1 + l * wet2 + xr * dry;
  }
  return [outL, outR];
}

/** Equal-power pan of a mono signal: −1 left … 1 right. */
export function pan(x, p = 0) {
  const a = ((p + 1) * Math.PI) / 4;
  const l = Math.cos(a);
  const r = Math.sin(a);
  const L = new Float32Array(x.length);
  const R = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) {
    L[i] = x[i] * l;
    R[i] = x[i] * r;
  }
  return [L, R];
}
