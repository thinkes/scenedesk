// The waltz-noir sound world (see compose.mjs). Wong Kar-wai midnight HK: 3/4 melancholic minor string waltz, cello
// pulse, expressive viola.
import { SR, addInto, pan } from '../dsp.mjs';
import { bowedString, hz, uprightBass } from '../instruments.mjs';
import { finishScore } from '../score.mjs';

export function composeWaltzNoir(timeline, { mood, seed }) {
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
