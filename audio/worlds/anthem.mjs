// The anthem sound world (see compose.mjs). Accelerating match-cut anthem: airy drone -> 2-beat taiko -> 1-beat drive
// -> half-beat roll -> bronze gong release.
import { SR, addInto, pan } from '../dsp.mjs';
import { bowedString, bronzeGong, cinemaBoom, concertSnare, feltPiano, hihat, hz, rimshot, synthBass, taiko, warmPad } from '../instruments.mjs';
import { sampleChord, sampleFx, sampleHit, sampleNote } from '../sampler.mjs';
import { finishScore, gridOf } from '../score.mjs';

/** Accelerating 5-act match-cut anthem powered by real CC0 concert-hall samples (with DSP fallback). */
export function composeAnthem(timeline, { mood, seed }) {
  const duration = timeline.duration;
  const n = Math.round((duration + 0.5) * SR);
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  const grid = gridOf(timeline);
  const bpm = grid ? grid.bpm : 115.2;
  const beat = 60 / bpm;
  const place = (mono, at, panTo, g = 1) => {
    if (at < -0.01 || at >= duration) return;
    const [l, rr] = pan(mono, panTo);
    const s = Math.max(0, Math.round(at * SR));
    addInto(L, l, s, g);
    addInto(R, rr, s, g);
  };
  const placeStereo = (pair, at, g = 1) => {
    if (!pair || at < -0.01 || at >= duration) return;
    const s = Math.max(0, Math.round(at * SR));
    addInto(L, pair[0], s, g);
    addInto(R, pair[1], s, g);
  };
  const phaseMark = (name, fallback) => {
    const m = (timeline.marks ?? []).find((x) => x.kind === 'phase' && x.name === name);
    return m ? m.start : fallback;
  };
  const act2 = Math.min(duration * 0.25, phaseMark('act2', Math.min(beat * 4, duration * 0.1)));
  const act3 = Math.min(duration * 0.5, phaseMark('act3', Math.max(act2 + beat * 2, duration * 0.26)));
  const climax = Math.min(duration * 0.78, phaseMark('climax', Math.max(act3 + beat * 4, duration * 0.65)));
  const release = Math.min(duration - 0.5, phaseMark('release', Math.max(climax + beat * 2, duration * 0.825)));

  // Act I: Real concert cello section + resonant harp fifths breathing out of stillness
  if (act2 > 0.2) {
    const openDur = Math.min(act2 + beat * 2.5, duration);
    const cellos = sampleChord('cello', [38, 45], openDur, 0.52, { attack: 0.45, release: 0.7 });
    if (cellos) placeStereo(cellos, 0, 0.95);
    else {
      const [dl, dr] = warmPad([50, 57, 62, 66], openDur, 0.32);
      addInto(L, dl, 0);
      addInto(R, dr, 0);
    }
    const h1 = sampleNote('harp', 62, Math.min(2.8, duration), 0.48, { attack: 0.004, release: 0.4, panBias: -0.22 });
    if (h1) placeStereo(h1, 0.06, 0.9);
    else place(feltPiano(hz(62), Math.min(2.6, duration), 0.42, seed + 1), 0.05, -0.2, 0.55);
    if (act2 > beat * 2) {
      const h2 = sampleNote('harp', 69, Math.min(2.6, duration - beat * 2), 0.42, { attack: 0.004, release: 0.4, panBias: 0.24 });
      if (h2) placeStereo(h2, beat * 2, 0.85);
      else place(feltPiano(hz(69), Math.min(2.4, duration - beat * 2), 0.36, seed + 2), beat * 2, 0.24, 0.48);
    }
  }

  // Rising concert string harmonies from Act II through Climax (Dmaj9 -> Bm7 -> Gmaj7 -> Asus4)
  const chords = [
    { bass: 38, cello: [38, 45], violin: [50, 54, 57], top: 62 },
    { bass: 35, cello: [35, 42], violin: [47, 50, 54], top: 64 },
    { bass: 43, cello: [43, 47], violin: [50, 55, 59], top: 66 },
    { bass: 45, cello: [45, 50], violin: [52, 57, 61], top: 69 },
  ];
  const barLen = beat * 4;
  let bi = 0;
  for (let tBar = act2; tBar < release - 0.1; tBar += barLen) {
    const ch = chords[bi % chords.length];
    const segLen = Math.min(barLen * 1.12, release - tBar + 0.12);
    const inClimax = tBar >= climax - 0.05;
    const inAct3 = tBar >= act3 - 0.05;
    const energy = inClimax ? 0.88 : inAct3 ? 0.64 : 0.42;
    const celloBed = sampleChord('cello', ch.cello, Math.max(0.6, segLen), energy * 0.72, { attack: 0.28, release: 0.45 });
    const violinBed = inAct3 ? sampleChord('violin', ch.violin, Math.max(0.6, segLen), energy * 0.68, { attack: 0.24, release: 0.42 }) : null;
    if (celloBed) {
      placeStereo(celloBed, tBar, 0.92);
      if (violinBed) placeStereo(violinBed, tBar, inClimax ? 0.95 : 0.78);
    } else {
      const [pl, pr] = warmPad(ch.violin.map((m) => m + 12), Math.max(0.6, segLen), energy * 0.65);
      addInto(L, pl, Math.round(tBar * SR));
      addInto(R, pr, Math.round(tBar * SR));
      place(bowedString(hz(ch.bass + 12), Math.max(0.5, segLen * 0.96), energy * 0.55, seed + bi * 13), tBar, -0.18, 0.62);
    }
    if (inClimax) {
      // Soaring octave violin sustain in climax
      const highVln = sampleNote('violin', ch.top, Math.max(0.6, segLen), 0.55, { attack: 0.18, release: 0.35, panBias: 0.15 });
      if (highVln) placeStereo(highVln, tBar, 0.88);
    }
    bi++;
  }

  // Act II (2-beat hits): Real concert bass drum + wooden claves + upright piano fifths
  let k2 = 0;
  for (let at = act2; at < act3 - 0.04; at += beat * 2) {
    const vel = 0.72 + k2 * 0.05;
    const bd = sampleHit(k2 % 2 === 0 ? 'bassdrum-1' : 'bassdrum-2', { velocity: vel, maxSeconds: 1.6 });
    const cl = sampleHit(k2 % 2 === 0 ? 'claves-1' : 'claves-2', { velocity: 0.48, panBias: k2 % 2 === 0 ? -0.22 : 0.22 });
    const pn = sampleNote('piano', k2 % 2 === 0 ? 62 : 66, beat * 2.4, 0.46, { attack: 0.004, release: 0.4, panBias: k2 % 2 === 0 ? -0.25 : 0.25 });
    if (bd) placeStereo(bd, at, 0.92);
    else place(taiko(vel, seed + 100 + k2), at, 0, 0.72);
    if (cl) placeStereo(cl, at, 0.72);
    else place(rimshot(0.42, seed + 120 + k2), at, k2 % 2 === 0 ? -0.18 : 0.18, 0.42);
    if (pn) placeStereo(pn, at, 0.75);
    else place(feltPiano(hz(k2 % 2 === 0 ? 74 : 76), beat * 2.2, 0.38, seed + 140 + k2), at, k2 % 2 === 0 ? -0.3 : 0.3, 0.5);
    k2++;
  }

  // Act III (1-beat drive): Real concert bass drum + claves + tambourine shimmer + harp accents on every beat
  let k3 = 0;
  for (let at = act3; at < climax - 0.04; at += beat) {
    const progress = (at - act3) / Math.max(0.5, climax - act3);
    const v = 0.68 + 0.26 * progress;
    const down = k3 % 4 === 0;
    const bd = sampleHit(down ? 'bassdrum-1' : 'bassdrum-2', { velocity: down ? v : v * 0.76, rate: down ? 1 : 1.05, maxSeconds: 1.3 });
    const cl = sampleHit(k3 % 2 === 0 ? 'claves-1' : 'claves-2', { velocity: 0.44 + 0.2 * progress, panBias: k3 % 2 === 0 ? -0.24 : 0.24 });
    if (bd) placeStereo(bd, at, down ? 0.96 : 0.8);
    else place(taiko(down ? v : v * 0.78, seed + 200 + k3), at, 0, down ? 0.85 : 0.68);
    if (cl) placeStereo(cl, at, 0.78);
    else place(rimshot(0.45 + 0.2 * progress, seed + 250 + k3), at, k3 % 2 === 0 ? -0.22 : 0.22, 0.52);

    // Subtle organic tambourine shimmer on off-beats
    if (at + beat * 0.5 < climax - 0.04) {
      const tb = sampleHit('tambourine', { velocity: 0.26 + 0.18 * progress, maxSeconds: 0.3, panBias: 0.3 });
      if (tb) placeStereo(tb, at + beat * 0.5, 0.65);
      else place(hihat(0.22 + 0.18 * progress, seed + 300 + k3), at + beat * 0.5, 0.26, 0.38);
    }
    // Warm sub foundation & crystalline piano/harp punctuation on strong beats
    const ch = chords[Math.floor(k3 / 4) % chords.length];
    if (down || k3 % 4 === 2) {
      place(synthBass(hz(ch.bass), beat * 1.5, 0.34 + 0.14 * progress), at, 0, 0.55);
      const hp = sampleNote('harp', ch.top + (down ? 0 : 7), beat * 2.2, 0.38 + 0.12 * progress, { attack: 0.004, release: 0.35, panBias: down ? -0.28 : 0.28 });
      if (hp) placeStereo(hp, at, 0.72);
    }
    k3++;
  }

  // Act IV (half-beat double-time climax roll): Real concert snare & bass drum crescendo climbing to peak
  let k4 = 0;
  for (let at = climax; at < release - 0.04; at += beat * 0.5) {
    const progress = (at - climax) / Math.max(0.4, release - climax);
    const v = 0.58 + 0.42 * progress;
    const panSide = k4 % 2 === 0 ? -0.26 : 0.26;
    const sn = sampleHit(k4 % 2 === 0 ? 'snare-1' : 'snare-2', { velocity: v * 0.92, rate: 0.98 + (k4 % 3) * 0.015, maxSeconds: 0.45, panBias: panSide });
    if (sn) placeStereo(sn, at, 0.92);
    else place(concertSnare(v * 0.88, seed + 400 + k4), at, panSide, 0.74);

    if (k4 % 2 === 0 || progress > 0.5) {
      const bd = sampleHit(k4 % 2 === 0 ? 'bassdrum-1' : 'bassdrum-2', { velocity: v * (k4 % 2 === 0 ? 1.0 : 0.74), maxSeconds: 1.0, panBias: panSide * 0.25 });
      if (bd) placeStereo(bd, at, 0.98);
      else place(taiko(v * (k4 % 2 === 0 ? 0.96 : 0.72), seed + 450 + k4), at, panSide * 0.4, 0.88);
    }
    if (k4 % 4 === 0) {
      place(synthBass(hz(38 + (k4 >= 8 ? 7 : 0)), beat * 1.8, 0.48 + 0.18 * progress), at, 0, 0.65);
    }
    k4++;
  }

  // Accelerating 4s cinema tension riser climbing cleanly into the release drop
  if (release > act3 + 1.0) {
    const riserLen = Math.min(4.0, release - act3);
    const riser = sampleFx('cine-riser-4s', { velocity: 0.48, rate: 4.0 / riserLen, maxSeconds: riserLen, attack: 0.15, release: 0.03 });
    if (riser) placeStereo(riser, release - riserLen, 0.78);
  }

  // Act V: Clean silent release — deep cinema sub-drop, concert gong bloom, crystalline chime & open piano
  const tailLen = Math.max(0.8, duration - release);
  const subDrop = sampleFx('cine-sub-drop', { velocity: 0.92, maxSeconds: Math.min(2.8, tailLen) });
  if (subDrop) placeStereo(subDrop, release, 0.88);
  else {
    const relDrum = sampleHit('bassdrum-1', { velocity: 0.95, rate: 0.92, maxSeconds: Math.min(2.2, tailLen) });
    if (relDrum) placeStereo(relDrum, release, 0.95);
    place(cinemaBoom(0.55, seed + 900), release, 0, 0.65);
  }

  const gongSwell = sampleFx('cine-gong-swell', { velocity: 0.72, maxSeconds: Math.min(tailLen, 4.4) });
  if (gongSwell) placeStereo(gongSwell, release, 0.82);
  else {
    const relGong = sampleHit('gong', { velocity: 0.78, maxSeconds: Math.min(tailLen, 4.4) });
    if (relGong) placeStereo(relGong, release, 0.85);
    else place(bronzeGong(hz(62), Math.min(tailLen, 4.2), 0.78, seed + 901), release, 0.05, 0.8);
  }

  // Delicate crystalline bell harmonic shimmer (D6 glockenspiel + warm upright piano + harp echo)
  const chime1 = sampleNote('glock', 86, Math.min(tailLen, 3.4), 0.52, { attack: 0.002, release: 0.8, panBias: -0.14 });
  if (chime1) placeStereo(chime1, release + 0.03, 0.78);
  const relPiano = sampleChord('piano', [50, 62, 69, 74, 78], Math.min(tailLen, 4.1), 0.74, { attack: 0.012, release: 1.2 });
  if (relPiano) placeStereo(relPiano, release + 0.04, 0.92);
  else place(feltPiano(hz(81), Math.min(tailLen, 3.6), 0.44, seed + 902), release + 0.04, -0.25, 0.55);
  if (tailLen > 1.8) {
    const echoHarp = sampleNote('harp', 74, Math.min(tailLen - 1.2, 2.8), 0.44, { attack: 0.004, release: 0.9, panBias: 0.22 });
    if (echoHarp) placeStereo(echoHarp, release + 1.35, 0.78);
  }

  const relStrings = sampleChord('violin', [50, 54, 57, 62], Math.min(tailLen, 4.1), 0.62, { attack: 0.35, release: 1.4 });
  if (relStrings) placeStereo(relStrings, release + 0.12, 0.88);
  else {
    const [rl, rr] = warmPad([50, 57, 62, 66, 69, 76], Math.min(tailLen, 4.2), 0.42);
    addInto(L, rl, Math.round(release * SR));
    addInto(R, rr, Math.round(release * SR));
  }

  const plan = [
    { section: 'open', from: 0, to: act2, lead: 'concert cello & harp' },
    { section: 'awaken', from: act2, to: act3, lead: '2-beat bass drum, claves & piano' },
    { section: 'drive', from: act3, to: climax, lead: '1-beat orchestral strings & percussion' },
    { section: 'climax', from: climax, to: release, lead: 'half-beat concert snare, bass drum & riser crescendo' },
    { section: 'release', from: release, to: duration, lead: 'cinema sub-drop, concert gong, crystalline chime & open piano' },
  ];
  const { left, right } = finishScore(L, R, duration, { room: 0.68, damp: 0.38, wet: 0.2, fadeIn: 0.12, fadeOut: 1.35 });
  return { left, right, mood, world: 'anthem', plan };
}
