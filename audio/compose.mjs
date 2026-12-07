// Music composed in code: an original score for a film, written to its timeline. Everything here is our own,
// so the score is the film's to use (CC0), and the same film, mood and seed always give the same music.
//
// A score is a drone, a plucked string (Karplus-Strong, between a guqin and a pipa), a breathy end-blown flute,
// and, by mood, bells, a frame drum or a wood block, in a Chinese pentatonic mode, through one room. It is
// shaped by the timeline: an opening before the first line, one section per chapter (the drone moves and the
// lead changes hands), sparse phrases that answer the narration in its gaps and lie low under it, and a
// cadence at the end.
import { rngSeeded } from '../engine/runtime/random.js';
import { SR, addInto, biquad, filter, noise, normalizePeak, pan, reverb } from './dsp.mjs';

export const MODES = { gong: [0, 2, 4, 7, 9], shang: [0, 2, 5, 7, 10], jue: [0, 3, 5, 8, 10], zhi: [0, 2, 5, 7, 9], yu: [0, 3, 5, 7, 10] };

export const MOODS = {
  calm: { mode: 'gong', root: 50, bpm: 63, lead: 'pluck', second: 'flute', drone: 0.12, perc: null, bells: 0.15, density: 0.5, note: 'quiet, open, unhurried: stories, philosophy, landscapes' },
  wonder: { mode: 'zhi', root: 55, bpm: 66, lead: 'flute', second: 'pluck', drone: 0.1, perc: null, bells: 0.4, density: 0.5, note: 'curiosity and discovery: science, nature, a reveal' },
  sorrow: { mode: 'yu', root: 45, bpm: 56, lead: 'flute', second: 'pluck', drone: 0.14, perc: null, bells: 0, density: 0.38, note: 'loss, the past, endings' },
  tension: { mode: 'yu', root: 40, bpm: 72, lead: 'pluck', second: null, drone: 0.16, perc: 'drum', bells: 0, density: 0.55, note: 'conflict, danger, mystery' },
  bright: { mode: 'gong', root: 55, bpm: 84, lead: 'pluck', second: 'flute', drone: 0.07, perc: 'block', bells: 0.2, density: 0.65, note: 'light, playful, everyday life' },
  epic: { mode: 'yu', root: 38, bpm: 76, lead: 'flute', second: 'pluck', drone: 0.18, perc: 'drum', bells: 0.1, density: 0.55, note: 'history, battles, the rise and fall of states' },
};

const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

// ------------------------------------------------------------------------------------------- instruments

/** A plucked string: Karplus-Strong with a tuned fractional delay, a soft excitation and a wooden body. */
function pluck(f, seconds, velocity, seed, { brightness = 0.55, t60 = 4.5 } = {}) {
  const n = Math.round(seconds * SR);
  const out = new Float32Array(n);
  // the loop is the delay line, a two-point average (half a sample) and an all-pass for the fraction left over
  const D = SR / f;
  const Di = Math.max(2, Math.floor(D - 1));
  const fr = D - Di - 0.5;
  const c = (1 - fr) / (1 + fr);
  const buf = new Float32Array(Di);
  const exc = noise(Di, seed, 'pluck', f);
  // a softer pluck at lower velocity: the excitation is low-passed; plucking near the end of the string
  // takes out the harmonics that have a node there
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
  // the body: a little warmth low, a little wood in the middle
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

/** A small bell: inharmonic partials, each fading at its own rate. */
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

/** A frame drum: a low thump that drops in pitch, with skin noise. */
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

/** A wood block: a short, hollow click. */
function block(velocity, seed) {
  const n = Math.round(0.12 * SR);
  const x = filter(noise(n, seed, 'block'), biquad('bandpass', 1250, 6));
  for (let i = 0; i < n; i++) x[i] *= Math.exp(-i / (0.018 * SR)) * velocity * 4;
  return x;
}

// ------------------------------------------------------------------------------------------- the score

/**
 * The sections of a film: an opening, one per chapter, and a close.
 * @returns {{ from: number, to: number, kind: 'open' | 'chapter' | 'close', index: number }[]}
 */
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

/**
 * Compose a score for a timeline.
 * @param {object} timeline
 * @param {{ mood?: string, seed?: number }} [options]
 * @returns {{ left: Float32Array, right: Float32Array, mood: string, plan: object[] }}
 */
export function compose(timeline, { mood = 'calm', seed = 1 } = {}) {
  const m = MOODS[mood];
  if (!m) throw new Error(`no mood called '${mood}'; there are ${Object.keys(MOODS).join(', ')}`);
  const r = rngSeeded(seed, 'score', mood);
  const duration = timeline.duration;
  const n = Math.round((duration + 0.5) * SR);
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  const beat = 60 / m.bpm;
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

  const sections = sectionsOf(timeline);
  // the drone moves with the chapters: tonic, then the fifth or the fourth degree, home at the end
  const droneDegrees = [0, 3, 2, 3, 0];
  sections.forEach((sec, si) => {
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
      // the cadence: the tonic, its fifth and its octave, unhurried, then a bell
      const t0 = sec.from + 0.2;
      [0, 3, 5].forEach((d, i) => place(pluck(hz(degree(d, root + 12)), 5, 0.75 - i * 0.1, seed + 900 + i), t0 + i * beat * 0.5, -0.2 + i * 0.2, 0.9));
      if (m.bells > 0) place(bell(hz(degree(0, root + 36)), 4, 0.7), t0 + beat * 2, 0.45, 0.8);
      return;
    }
    // phrases of two bars, then a bar of rest, so the narration has room
    let t = sec.from + (sec.kind === 'open' ? 0.3 : 0.1);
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
      // the phrase comes home to a steady degree: the tonic or the fifth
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
          // a grace note a step below, now and then
          if (r.next() < 0.18) place(pluck(hz(degree(note.d - 1, m.root)), 1.2, vel * 0.5, seed + phrase * 31 + note.at * 7 + 3), at - 0.07, -0.25, 0.8);
          place(pluck(hz(midi), Math.max(2.5, note.len * beat + 2), vel, seed + phrase * 31 + note.at * 7), at, -0.25);
        } else {
          place(flute(hz(midi), Math.max(0.6, note.len * beat * 0.95), vel * 0.7, seed + phrase * 29 + note.at), at, 0.25, 0.75);
        }
      }
      // the other voice answers in the rest bar, sometimes
      const restAt = t + 8 * beat;
      if (answer && restAt < sec.to - beat && r.next() < 0.55) {
        const ad = d + [-2, 0, 2][Math.floor(r.next() * 3)];
        const midi = degree(Math.max(2, Math.min(11, ad)), m.root + (answer === 'flute' ? 12 : 0));
        if (answer === 'flute') place(flute(hz(midi), beat * 3, 0.45, seed + phrase * 13), restAt, 0.3, 0.7);
        else place(pluck(hz(midi), 3.5, 0.5, seed + phrase * 13), restAt, -0.3, 0.85);
      }
      if (m.bells > 0 && r.next() < m.bells) place(bell(hz(degree(Math.floor(r.next() * 5), m.root + 36)), 3.5, 0.5), t + beat * 4 * Math.floor(r.next() * 2), 0.45, 0.6);
      if (m.perc === 'drum') {
        for (let b = 0; b < 12; b += 2) {
          const at = t + b * beat;
          if (at < sec.to) place(drum(1.2, (b % 4 === 0 ? 0.8 : 0.45) * (quiet ? 0.7 : 1), seed + b), at, 0, 0.8);
        }
      }
      if (m.perc === 'block') {
        for (let b = 0; b < 8; b++) {
          const at = t + b * beat;
          if (at < sec.to && r.next() < 0.6) place(block(b % 2 === 0 ? 0.6 : 0.35, seed + b), at, 0.35, 0.5);
        }
      }
      t += 12 * beat;
      phrase++;
    }
  });

  // one room for everything, then a level the mix can rely on
  const [wl, wr] = reverb(L, R, { room: 0.84, damp: 0.38, wet: 0.34, dry: 0.92, width: 1, tail: 0.5 });
  const total = Math.round(duration * SR);
  const left = wl.slice(0, total);
  const right = wr.slice(0, total);
  // fade in over the opening second and out over the last three
  for (let i = 0; i < total; i++) {
    const t = i / SR;
    const g = Math.min(1, t / 1.2) * Math.min(1, (duration - t) / 3);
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
  return { left, right, mood, plan };
}

export { normalizePeak };
