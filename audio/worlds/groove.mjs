// The groove sound world (see compose.mjs). Modern editorial Vox/product demo: woody marimba, Rhodes chords, fingered
// bass, rimshot.
import { rngSeeded } from '../../engine/runtime/random.js';
import { SR, addInto, pan } from '../dsp.mjs';
import { feltPiano, hihat, hz, kick808, marimba, rimshot, synthBass } from '../instruments.mjs';
import { breathe, finishScore, gridOf } from '../score.mjs';

export function composeGroove(timeline, { mood, seed }) {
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
  // a breath before each new chapter, so the turn lands in the quiet
  breathe(L, R, timeline);
  const { left, right } = finishScore(L, R, duration, { room: 0.45, damp: 0.5, wet: 0.16, fadeIn: 0.08, fadeOut: 1.2 });
  return { left, right, mood, world: 'groove', plan: [{ section: 'groove', from: 0, to: duration, lead: 'marimba' }] };
}
