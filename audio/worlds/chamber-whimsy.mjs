// The chamber-whimsy sound world (see compose.mjs). Wes Anderson diorama: dry staccato pizzicato, glockenspiel,
// harpsichord, crisp snare march.
import { SR, addInto, pan } from '../dsp.mjs';
import { glockenspiel, hz, pizzicato, rimshot } from '../instruments.mjs';
import { breathe, finishScore } from '../score.mjs';

export function composeChamberWhimsy(timeline, { mood, seed }) {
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
  // a breath before each new chapter, so the turn lands in the quiet
  breathe(L, R, timeline);
  const { left, right } = finishScore(L, R, duration, { room: 0.28, damp: 0.65, wet: 0.12, fadeIn: 0.06, fadeOut: 0.9 });
  return { left, right, mood, world: 'chamber-whimsy', plan: [{ section: 'chamber', from: 0, to: duration, lead: 'pizzicato & glockenspiel' }] };
}
