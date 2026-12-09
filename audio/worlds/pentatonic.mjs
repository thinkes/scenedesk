// The pentatonic sound world (see compose.mjs). Chinese pentatonic guqin/pipa pluck, xiao flute, bell, frame drum
// (explainers, ink-wash).
import { rngSeeded } from '../../engine/runtime/random.js';
import { SR, addInto, pan } from '../dsp.mjs';
import { bell, block, drone, drum, flute, hz, pluck } from '../instruments.mjs';
import { finishScore, gridOf, gridSections, MODES, MOODS, sectionsOf } from '../score.mjs';

/** The classic Chinese pentatonic composer (ink-wash and hand-drawn explainers). */
export function composePentatonic(timeline, { mood, seed }) {
  const m = MOODS[mood];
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
