// Beds: the ground the film stands on, under everything (§6.14). sound/beds.json lists them:
//   [{ id, sound, from, to, fadeIn, fadeOut, gainDb, why }]   from/to: anchors or seconds
// Without the file, beds are planned from the film itself: the style's room tone under the whole film, and the
// weather of each shot (snow → wind, rain → rain …) from the style's atmosphere section, starting a little
// before its shot (a J cut in sound). Beds loop without a click and step 6 dB aside under every line.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { resolveAnchor } from '../engine/runtime/anchors.js';
import { SR } from './dsp.mjs';
import { bedGain } from './ducking.mjs';

const at = (spec, timeline) => (typeof spec === 'number' ? spec : resolveAnchor(spec, timeline));

/**
 * Beds planned from the film: room tone, and each shot's weather.
 * @param {object} film from loadFilm()
 * @param {{ id, start, end, air?: string[] }[]} shots window.film.shots
 */
export function planBeds(film, shots = []) {
  const style = film.style.json;
  const beds = [];
  const room = film.settings.sound?.bed ?? style.sound?.bed;
  // synth:room sits near -60 dBFS so +12 dB brings it to -48 dBFS; pack:/user: beds are levelled near -26 dBFS RMS
  const roomGain = room === 'synth:room' ? 12 : -22;
  if (room) beds.push({ id: 'room', sound: room, from: 'film.start', to: 'film.end', fadeIn: 1, fadeOut: 2, gainDb: roomGain, why: 'the room the story is told in, so silence is never dead air' });
  const atmo = style.atmosphere ?? {};
  for (const shot of shots) {
    for (const kind of shot.air ?? []) {
      const sound = atmo[kind]?.bed;
      if (!sound) continue;
      const prev = beds.at(-1);
      if (prev && prev.sound === sound && typeof prev.to === 'number' && shot.start - prev.to < 0.6) {
        prev.to = shot.end + 0.3;
        prev.why = `${prev.why}; continues through ${shot.id}`;
        continue;
      }
      beds.push({ id: `${shot.id}-${kind}`, sound, from: Math.max(0, shot.start - 0.8), to: shot.end + 0.3, fadeIn: 0.8, fadeOut: 0.8, gainDb: -6, why: `the ${kind} of shot ${shot.id}, heard just before it is seen` });
    }
  }
  return beds;
}

/** The film's beds: sound/beds.json, or planned. */
export function readBeds(film, shots) {
  const file = join(film.dir, 'sound', 'beds.json');
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'));
  return planBeds(film, shots);
}

/**
 * The beds stem, stereo.
 * @param {object[]} beds
 * @param {object} timeline
 * @param {(name: string) => { takes: { pcm: Float32Array }[] }} sound resolved sounds
 */
export function renderBeds(beds, timeline, sound) {
  const n = Math.round(timeline.duration * SR);
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  const duck = bedGain(timeline);
  for (const bed of beds) {
    const from = Math.max(0, at(bed.from, timeline));
    const to = Math.min(timeline.duration, at(bed.to, timeline));
    if (!(to > from)) continue;
    const { takes } = sound(bed.sound);
    const loop = takes[0].pcm;
    // the right channel starts half a loop later, so the bed is wide without being two copies
    const offsetR = Math.floor(loop.length / 2);
    const g = 10 ** ((bed.gainDb ?? 0) / 20);
    const a = Math.round(from * SR);
    const b = Math.round(to * SR);
    const fi = Math.max(1, (bed.fadeIn ?? 0.5) * SR);
    const fo = Math.max(1, (bed.fadeOut ?? 0.5) * SR);
    for (let i = a; i < b; i++) {
      const k = i - a;
      const fade = Math.min(1, k / fi) * Math.min(1, (b - i) / fo);
      const gain = g * fade * 10 ** (duck(i / SR) / 20);
      L[i] += loop[k % loop.length] * gain;
      R[i] += loop[(k + offsetR) % loop.length] * gain;
    }
  }
  return [L, R];
}
