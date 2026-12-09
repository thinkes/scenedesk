// Music composed in code: original scores written to a film's timeline (CC0).
// Ten sound worlds, so each genre and aesthetic has a sound of its own:
//   pentatonic     Chinese pentatonic guqin/pipa pluck, xiao flute, bell, frame drum (explainers, ink-wash)
//   stomp          Apple/Nike high-energy percussion: 808 kick, layered clap, 16th hi-hat, sub-bass, silence drop
//   groove         Modern editorial Vox/product demo: woody marimba, Rhodes chords, fingered bass, rimshot
//   cinematic      Widescreen landscape/lookbook/anthem: felt piano, warm Lydian pads, horizon sub-swell, taiko
//   anthem         Accelerating match-cut anthem: airy drone -> 2-beat taiko -> 1-beat drive -> half-beat roll -> bronze gong release
//   waltz-noir     Wong Kar-wai midnight HK: 3/4 melancholic minor string waltz, cello pulse, expressive viola
//   chamber-whimsy Wes Anderson diorama: dry staccato pizzicato, glockenspiel, harpsichord, crisp snare march
//   jazz-noir      1940s Film Noir: walking upright double bass, smoky tremolo vibraphone, swung brushed ride
//   doc-pulse      Investigative documentary: understated pulsing muted piano ostinato & solemn cello pedal
//   chrono-pulse   Clean noise-free dark-tech pulse: warm sine sub, plucked piano/harp arpeggios, soft harmonic step chimes
//
// The instruments are in instruments.mjs, what every score shares in score.mjs, and each world's composer in
// worlds/<world>.mjs.
import { normalizePeak } from './dsp.mjs';
import { MOODS, WORLDS } from './score.mjs';
import { composeAnthem } from './worlds/anthem.mjs';
import { composeChamberWhimsy } from './worlds/chamber-whimsy.mjs';
import { composeChronoPulse } from './worlds/chrono-pulse.mjs';
import { composeCinematic } from './worlds/cinematic.mjs';
import { composeDocPulse } from './worlds/doc-pulse.mjs';
import { composeGroove } from './worlds/groove.mjs';
import { composeJazzNoir } from './worlds/jazz-noir.mjs';
import { composePentatonic } from './worlds/pentatonic.mjs';
import { composeStomp } from './worlds/stomp.mjs';
import { composeWaltzNoir } from './worlds/waltz-noir.mjs';

export { gridSections, MODES, MOODS, sectionsOf, WORLDS } from './score.mjs';

const COMPOSERS = Object.freeze({
  pentatonic: composePentatonic,
  stomp: composeStomp,
  groove: composeGroove,
  cinematic: composeCinematic,
  'waltz-noir': composeWaltzNoir,
  'chamber-whimsy': composeChamberWhimsy,
  'jazz-noir': composeJazzNoir,
  'doc-pulse': composeDocPulse,
  anthem: composeAnthem,
  'chrono-pulse': composeChronoPulse,
});

/**
 * Compose a score for a timeline. Pass `world` to select a genre-authentic sound world
 * (`pentatonic`, `stomp`, `groove`, `cinematic`, `anthem`, `waltz-noir`, `chamber-whimsy`, `jazz-noir`, `doc-pulse`, `chrono-pulse`).
 * Defaults to `pentatonic` for full compatibility with classic explainer styles.
 * @param {object} timeline
 * @param {{ mood?: string, world?: string, seed?: number }} [options]
 * @returns {{ left: Float32Array, right: Float32Array, mood: string, world: string, plan: object[] }}
 */
export function compose(timeline, { mood = 'calm', world = 'pentatonic', seed = 1 } = {}) {
  const m = MOODS[mood];
  if (!m) throw new Error(`no mood called '${mood}'; there are ${Object.keys(MOODS).join(', ')}`);
  if (!WORLDS[world]) throw new Error(`no sound world called '${world}'; there are ${Object.keys(WORLDS).join(', ')}`);
  const score = COMPOSERS[world](timeline, { mood, seed });
  if (timeline.lines?.length) levelUnderVoice(score);
  return score;
}

/** How loud (RMS, dBFS) a score sits under narration before the mix's cue gain and ducking: as a pentatonic one. */
export const NARRATED_RMS_DB = -25;

/**
 * Bring a narrated film's score to one loudness, whatever its world: a dense loop and a sparse pentatonic score then
 * sit at the same depth under the voice. Never louder than the score's -3 dBFS peak allows. A voiceless film keeps
 * its world's own level, for there the music is the soundtrack.
 */
function levelUnderVoice(score) {
  const { left, right } = score;
  let sum = 0;
  let peak = 0;
  for (let i = 0; i < left.length; i++) {
    sum += left[i] * left[i] + right[i] * right[i];
    peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
  }
  if (!sum || !peak) return;
  const rmsDb = 10 * Math.log10(sum / (2 * left.length));
  const gain = Math.min(10 ** ((NARRATED_RMS_DB - rmsDb) / 20), 10 ** (-3 / 20) / peak);
  for (let i = 0; i < left.length; i++) {
    left[i] *= gain;
    right[i] *= gain;
  }
}

export { normalizePeak };
