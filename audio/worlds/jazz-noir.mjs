// The jazz-noir sound world (see compose.mjs). 1940s Film Noir: walking upright double bass, smoky tremolo
// vibraphone, swung brushed ride.
import { SR, addInto, pan } from '../dsp.mjs';
import { brushRide, hz, uprightBass, vibraphone } from '../instruments.mjs';
import { finishScore } from '../score.mjs';

export function composeJazzNoir(timeline, { mood, seed }) {
  const duration = timeline.duration;
  const n = Math.round((duration + 0.5) * SR);
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  const beat = 60 / 74; // Smoky slow midnight noir jazz
  const bpb = 4;
  const lines = timeline.lines ?? [];
  const speaking = (t) => lines.some((l) => t >= l.start - 0.1 && t < l.end + 0.2);
  const place = (mono, at, panTo, g = 1) => {
    if (at < 0 || at >= duration) return;
    const [l, rr] = pan(mono, panTo);
    addInto(L, l, Math.round(at * SR), g);
    addInto(R, rr, Math.round(at * SR), g);
  };
  // C minor noir walking bass + smoky vibraphone minor-9th voicings
  const walk = [
    [36, 39, 41, 42], // Cm9 walk up to F
    [41, 44, 43, 41], // Fm9 walk
    [38, 41, 44, 43], // Dm7b5 -> G7
    [43, 41, 39, 38], // G7alt back to C
  ];
  const vibs = [
    [60, 63, 67, 70, 74], // Cm9
    [60, 63, 65, 68, 72], // Fm9
    [60, 62, 65, 68],     // Dm7b5
    [59, 63, 65, 68],     // G7b9
  ];
  const totalBeats = Math.floor(duration / beat);
  for (let b = 0; b <= totalBeats; b++) {
    const at = b * beat;
    if (at >= duration - 0.4) break;
    const barIdx = Math.floor(b / bpb);
    const pos = b % bpb;
    const quiet = speaking(at);
    const q = quiet ? 0.7 : 1;
    // Walking upright double bass on every quarter beat
    const bMidi = walk[barIdx % walk.length][pos];
    place(uprightBass(hz(bMidi), beat * 1.15, (pos === 0 ? 0.85 : 0.72) * q, seed + b * 5), at, -0.18, 0.85);
    // Swung brushed ride cymbal ("spang-a-lang", triplet swing at 0.66 beat)
    place(brushRide(0.55 * q, seed + b * 7, { accent: pos === 1 || pos === 3 }), at, 0.35, 0.55);
    if (pos === 1 || pos === 3) {
      place(brushRide(0.42 * q, seed + b * 7 + 1), at + beat * 0.66, 0.35, 0.48);
    }
    // Smoky tremolo vibraphone minor-9th chord rolled gently on beat 1 (and sparse accent on beat 3.66)
    if (pos === 0) {
      const chord = vibs[barIdx % vibs.length];
      chord.forEach((m, idx) => {
        place(vibraphone(hz(m), beat * 3.2, 0.34 * q), at + idx * 0.035, 0.12 + idx * 0.05, 0.58);
      });
    } else if (pos === 2 && !quiet) {
      const top = vibs[barIdx % vibs.length].at(-1);
      place(vibraphone(hz(top), beat * 1.8, 0.36), at + beat * 0.66, 0.25, 0.52);
    }
  }
  const { left, right } = finishScore(L, R, duration, { room: 0.74, damp: 0.42, wet: 0.32, fadeIn: 0.7, fadeOut: 2.2 });
  return { left, right, mood, world: 'jazz-noir', plan: [{ section: 'noir-jazz', from: 0, to: duration, lead: 'upright bass & vibraphone' }] };
}
