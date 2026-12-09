// The chrono-pulse sound world (see compose.mjs). Clean noise-free dark-tech pulse: warm sine sub, plucked piano/harp
// arpeggios, soft harmonic step chimes.
import { SR, addInto, biquad, filter, pan } from '../dsp.mjs';
import { feltPiano, hz } from '../instruments.mjs';
import { sampleChord, sampleHit, sampleNote } from '../sampler.mjs';
import { breathe, finishScore, gridOf } from '../score.mjs';

/**
 * Airy, uplifting, zero-fatigue acoustic chamber-fintech pulse powered by real CC0 concert samples:
 * crisp upright piano melody, light wooden claves & tambourine clockwork, breathing acoustic cello,
 * soaring upper-register violins in Act II's climax, and crystalline glockenspiel milestone accents.
 * Zero continuous sine bass drones, zero muddy synth pads, zero hypnotic ping-pong loops.
 */
export function composeChronoPulse(timeline, { mood, seed }) {
  const duration = timeline.duration;
  const n = Math.round((duration + 0.5) * SR);
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  const grid = gridOf(timeline);
  const bpm = grid ? grid.bpm : 108;
  const beat = 60 / bpm;
  const bpb = grid?.beatsPerBar ?? 4;
  const lines = timeline.lines ?? [];
  const speaking = (t) => lines.some((l) => t >= l.start - 0.1 && t < l.end + 0.2);

  const place = (mono, at, panTo, g = 1) => {
    if (at < -0.01 || at >= duration) return;
    const [l, rr] = pan(mono, panTo);
    addInto(L, l, Math.max(0, Math.round(at * SR)), g);
    addInto(R, rr, Math.max(0, Math.round(at * SR)), g);
  };
  const placeStereo = (pair, at, g = 1) => {
    if (!pair || at < -0.01 || at >= duration) return;
    const s = Math.max(0, Math.round(at * SR));
    addInto(L, pair[0], s, g);
    addInto(R, pair[1], s, g);
  };

  // Bright, uplifting neoclassical progression in C Major: Cmaj9 -> G6/B -> Am9 -> Fmaj7
  const prog = [
    { cello: 48, chord: [60, 64, 67, 74], mel: [76, null, 74, 72, null, 74, 79, null] },
    { cello: 47, chord: [59, 62, 67, 71], mel: [74, null, 71, 67, null, 71, 74, null] },
    { cello: 45, chord: [57, 60, 64, 71], mel: [72, null, 76, 74, null, 72, 69, null] },
    { cello: 41, chord: [53, 57, 60, 67], mel: [69, null, 72, 74, null, 76, 72, null] },
  ];

  // Cleanly split the musical arc around portal marks (Hook -> Main Race -> Closing Recap)
  const portalMarks = (timeline.marks ?? []).filter((m) => m.kind === 'portal').sort((a, b) => a.start - b.start);
  const stepMarks = (timeline.marks ?? []).filter((m) => m.kind === 'step');
  const startPulse = portalMarks[0] ? portalMarks[0].start : Math.min(duration * 0.12, beat * 4);
  const recapStart = portalMarks.length >= 2 ? portalMarks[portalMarks.length - 1].start : duration * 0.82;
  const raceMid = startPulse + (recapStart - startPulse) * 0.45;

  const barLen = beat * bpb;
  const totalHalf = Math.floor(duration / (beat * 0.5));
  for (let h = 0; h <= totalHalf; h++) {
    const at = h * (beat * 0.5);
    if (at >= duration - 0.45) break;
    const barIdx = Math.floor(h / (bpb * 2));
    const step = h % (bpb * 2); // 0..7 eighth-note grid
    const ch = prog[barIdx % prog.length];
    const inIntro = at < startPulse - 0.05;
    const inRecap = at >= recapStart - 0.05;
    const inClimax = !inIntro && !inRecap && at >= raceMid;
    const quiet = speaking(at);
    const q = quiet ? 0.55 : 1;

    // 1. Open, breathable acoustic Piano chord on bar downbeat (with gentle syncopated lift on beat 3.5 in race)
    if (step === 0) {
      const chDur = Math.min(inRecap ? barLen * 1.1 : barLen * 0.72, duration - at);
      const pnCh = sampleChord('piano', ch.chord, Math.max(0.45, chDur), (inIntro ? 0.36 : inRecap ? 0.42 : 0.46) * q, { attack: 0.008, release: 0.45 });
      if (pnCh) placeStereo(pnCh, at, 0.78);
      else place(feltPiano(hz(ch.chord[0]), chDur, 0.36 * q, seed + barIdx), at, -0.12, 0.65);

      // Organic short breathing acoustic Cello root (decays in 1.3s — never drones!)
      if (!inIntro) {
        const celDur = Math.min(inRecap ? barLen * 0.9 : beat * 2.1, duration - at);
        const cel = sampleNote('cello', ch.cello, Math.max(0.4, celDur), (inClimax ? 0.44 : 0.34) * q, { attack: 0.04, release: 0.48, panBias: -0.06 });
        if (cel) placeStereo(cel, at, 0.66);
      }

      // Soaring airy upper Violin harmony enters gracefully in the second half of the race + recap
      if (inClimax || inRecap) {
        const vDur = Math.min(barLen * 1.02, duration - at);
        const vNotes = inRecap ? [ch.chord[1], ch.chord[2]] : [ch.chord[2], ch.chord[3]];
        const vln = sampleChord('violin', vNotes, Math.max(0.5, vDur), (inRecap ? 0.26 : 0.34) * q, { attack: 0.32, release: 0.55 });
        if (vln) placeStereo(vln, at, 0.62);
      }
    }

    // 2. Human-phrased Piano & Harp melody with real musical rests (no robotic 8th-note monotony)
    const melNote = ch.mel[step];
    if (melNote != null) {
      const noteDur = Math.min(beat * (inRecap ? 2.0 : 1.35), duration - at);
      const panPos = step < 4 ? -0.16 : 0.16;
      if (inIntro) {
        if (step === 0 || step === 3 || step === 6) {
          const hp = sampleNote('harp', melNote, Math.max(0.35, noteDur), 0.36 * q, { attack: 0.004, release: 0.35, panBias: panPos });
          if (hp) placeStereo(hp, at, 0.72);
        }
      } else if (inRecap) {
        if (step === 0 || step === 2 || step === 5) {
          const hp = sampleNote('harp', melNote, Math.max(0.45, noteDur * 1.2), 0.38 * q, { attack: 0.004, release: 0.48, panBias: panPos });
          if (hp) placeStereo(hp, at, 0.72);
        }
      } else {
        const vel = (step === 0 ? 0.5 : step === 6 ? 0.44 : 0.36) * q;
        const pn = sampleNote('piano', melNote, Math.max(0.35, noteDur), vel, { attack: 0.005, release: 0.28, panBias: panPos });
        if (pn) placeStereo(pn, at, 0.76);
        else place(feltPiano(hz(melNote), noteDur, vel * 0.8, seed + h), at, panPos, 0.65);
        // Subtle harp shimmer doubling on beat 1 & 4 during climax
        if (inClimax && (step === 0 || step === 6)) {
          const hp = sampleNote('harp', melNote, Math.max(0.35, beat * 1.4), 0.28 * q, { attack: 0.004, release: 0.3, panBias: -panPos });
          if (hp) placeStereo(hp, at, 0.62);
        }
      }
    }

    // 3. Light, crisp clockwork percussion during Act II ONLY (zero low-end sub-kick mud!)
    if (!inIntro && !inRecap) {
      // Crisp wooden claves on beats 2 & 4 (step 2 and step 6)
      if (step === 2 || step === 6) {
        const cl = sampleHit(step === 2 ? 'claves-1' : 'claves-2', { velocity: (inClimax ? 0.34 : 0.24) * q, panBias: step === 2 ? -0.22 : 0.22 });
        if (cl) placeStereo(cl, at, 0.68);
      }
      // Subtle airy tambourine brush on off-beat 4 (step 5) & during climax step 1
      if (step === 5 || (inClimax && step === 1)) {
        const tb = sampleHit('tambourine', { velocity: (inClimax ? 0.2 : 0.14) * q, panBias: 0.28 });
        if (tb) placeStereo(tb, at, 0.56);
      }
      // Very gentle acoustic concert bass drum pulse on beat 1 only in climax (never booming!)
      if (inClimax && step === 0) {
        const bd = sampleHit(barIdx % 2 === 0 ? 'bassdrum-1' : 'bassdrum-2', { velocity: 0.24 * q });
        if (bd) placeStereo(bd, at, 0.48);
      }
    }
  }

  // Sparkling acoustic Glockenspiel bell notes on milestone marks (crisp high clarity, zero sub pressure)
  const bellScale = [84, 86, 88, 91, 93, 96];
  stepMarks.forEach((m, idx) => {
    const midi = bellScale[idx % bellScale.length];
    const gl = sampleNote('glock', midi, Math.min(1.8, Math.max(0.5, duration - m.start)), 0.38, { attack: 0.002, release: 0.65, panBias: idx % 2 === 0 ? -0.18 : 0.18 });
    if (gl) placeStereo(gl, m.start, 0.68);
  });

  // Gentle open final Cmaj9 concert piano + harp resolution
  const closeAt = Math.max(0, duration - 2.8);
  const finPiano = sampleChord('piano', [60, 64, 67, 71, 74], Math.min(2.7, duration - closeAt), 0.48, { attack: 0.015, release: 1.0 });
  if (finPiano) placeStereo(finPiano, closeAt, 0.72);
  const finHarp = sampleNote('harp', 79, Math.min(2.4, duration - closeAt), 0.34, { attack: 0.004, release: 0.85, panBias: 0.18 });
  if (finHarp) placeStereo(finHarp, closeAt + 0.12, 0.62);

  // Clean high-pass clarity trim (80 Hz) so low-end never clouds headphones or speakers
  const hp = biquad('highpass', 80, 0.707);
  const cleanL = filter(L, hp);
  const cleanR = filter(R, hp);

  const plan = [
    { section: 'hook', from: 0, to: Math.min(duration, startPulse), lead: 'open acoustic piano & harp' },
    { section: 'race', from: Math.min(duration, startPulse), to: Math.min(duration, recapStart), lead: 'bright piano motif, wooden claves, breathing cello & climax violins' },
    { section: 'recap', from: Math.min(duration, recapStart), to: duration, lead: 'open piano, harp & soft violins resolution' },
  ];
  // a breath before each new chapter of a narrated film, so the turn lands in the quiet (a beat-grid film has none)
  breathe(cleanL, cleanR, timeline);
  const { left, right } = finishScore(cleanL, cleanR, duration, { room: 0.52, damp: 0.38, wet: 0.16, fadeIn: 0.18, fadeOut: 1.45 });
  return { left, right, mood, world: 'chrono-pulse', plan };
}
