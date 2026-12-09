// The doc-pulse sound world (see compose.mjs). Investigative documentary: understated pulsing muted piano ostinato &
// solemn cello pedal.
import { SR, addInto, pan } from '../dsp.mjs';
import { bowedString, feltPiano, hz } from '../instruments.mjs';
import { breathe, finishScore } from '../score.mjs';

export function composeDocPulse(timeline, { mood, seed }) {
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
  // a breath before each new chapter, so the turn lands in the quiet
  breathe(L, R, timeline);
  const { left, right } = finishScore(L, R, duration, { room: 0.78, damp: 0.44, wet: 0.28, fadeIn: 0.9, fadeOut: 2.2 });
  return { left, right, mood, world: 'doc-pulse', plan: [{ section: 'doc-pulse', from: 0, to: duration, lead: 'muted piano & cello' }] };
}
