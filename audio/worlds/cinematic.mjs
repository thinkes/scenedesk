// The cinematic sound world (see compose.mjs). Widescreen landscape/lookbook/anthem: felt piano, warm Lydian pads,
// horizon sub-swell, taiko.
import { SR, addInto, pan } from '../dsp.mjs';
import { feltPiano, hz, synthBass, taiko, warmPad } from '../instruments.mjs';
import { breathe, finishScore, gridOf } from '../score.mjs';

export function composeCinematic(timeline, { mood, seed }) {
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
  // the taiko is for a film that rises (epic, tension, bright); a calm, wondering or sad one swells on its strings
  const drums = ['epic', 'tension', 'bright'].includes(mood);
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
    if (climax && drums) {
      for (let k = 0; k < bpb; k++) {
        const at = tBar + k * beat;
        if (at >= duration - 0.3 || isSilent(at)) continue;
        if (k === 0 || k === 2) place(taiko(k === 0 ? 0.85 : 0.58, seed + bi * 11 + k), at, 0, 0.78);
        if (k === 3) place(taiko(0.42, seed + bi * 11 + 9), at + beat * 0.5, 0.15, 0.62);
      }
    } else if (drums && finale && bi === Math.floor(bars * 0.72) && !isSilent(tBar)) {
      place(taiko(0.95, seed + 888), tBar, 0, 0.92);
    }
  }
  // a breath before each new chapter, so the turn lands in the quiet
  breathe(L, R, timeline);
  const { left, right } = finishScore(L, R, duration, { room: 0.88, damp: 0.32, wet: 0.38, fadeIn: 0.5, fadeOut: 2.2 });
  return { left, right, mood, world: 'cinematic', plan: [{ section: 'cinematic', from: 0, to: duration, lead: 'felt-piano & pad' }] };
}
