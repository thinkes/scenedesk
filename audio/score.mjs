// What every score shares: the modes, the sound worlds and the moods, the sections a timeline is cut into, and
// the last step of every score (the room, the fades and the level).
import { SR, reverb } from './dsp.mjs';

export const MODES = { gong: [0, 2, 4, 7, 9], shang: [0, 2, 5, 7, 10], jue: [0, 3, 5, 8, 10], zhi: [0, 2, 5, 7, 9], yu: [0, 3, 5, 7, 10] };

export const WORLDS = Object.freeze({
  pentatonic: 'Chinese pentatonic guqin, bamboo flute, bronze bell and frame drum',
  stomp: 'percussive kinetic stomp: punchy kick, crisp handclap, 16th hi-hat, sub-bass and silence drops',
  groove: 'modern editorial groove: woody marimba, warm Rhodes chords, bass pocket and crisp rimshot',
  cinematic: 'widescreen atmospheric cinema: intimate felt piano and warm Lydian pad swells; sweeping taiko when the mood is epic, tense or bright',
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

/**
 * A breath before each turn (docs/directing.md § Music): where a chapter after the first begins, the music falls
 * away over `fall` seconds, rests for `rest`, and comes back over `rise`, so that the turn lands in the quiet. For the
 * worlds that loop one figure under the whole film; the sectioned pentatonic score turns on its own.
 */
export function breathe(L, R, timeline, { fall = 0.6, rest = 0.25, rise = 0.9, floor = 0.15 } = {}) {
  const starts = (timeline.chapters ?? []).slice(1).map((c) => c.start).filter((t) => Number.isFinite(t) && t > fall + rest);
  for (const start of starts) {
    const a = Math.round((start - fall - rest) * SR);
    const b = Math.round((start - rest) * SR);
    const c = Math.round(start * SR);
    const d = Math.round((start + rise) * SR);
    for (let i = Math.max(0, a); i < Math.min(L.length, d); i++) {
      const g = i < b ? 1 - (1 - floor) * ((i - a) / (b - a)) : i < c ? floor : floor + (1 - floor) * ((i - c) / (d - c));
      L[i] *= g;
      R[i] *= g;
    }
  }
}

export const gridOf = (timeline) => (Array.isArray(timeline.beats) && timeline.beats.length > 1 && Number(timeline.bpm) > 0 ? timeline : null);

export function finishScore(L, R, duration, { room = 0.72, damp = 0.4, wet = 0.26, fadeIn = 0.8, fadeOut = 2.0 } = {}) {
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
