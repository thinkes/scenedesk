// The stomp sound world (see compose.mjs). Apple/Nike high-energy percussion: 808 kick, layered clap, 16th hi-hat,
// sub-bass, silence drop.
import { SR, addInto, pan } from '../dsp.mjs';
import { clap, hihat, hz, kick808, rimshot, synthBass, warmPad } from '../instruments.mjs';
import { finishScore, gridOf } from '../score.mjs';

export function composeStomp(timeline, { mood, seed }) {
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
