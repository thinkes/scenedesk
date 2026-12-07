// Light: a pass in the compositor that each style opts into (§6.14). This module holds the light state and
// how it changes with keys; engine/runtime/light.glsl.js draws it. Pure; runs in Node and in the page.
//
// State:
//   warmth     −1 (cool) … 1 (warm), for the time of day and the mood
//   exposure   in stops
//   dir, elevation   where a low raking light comes from, in degrees (for paper relief)
//   relief     how strongly the paper's own surface shows under that light (null: the style's default)
//   pools      up to four soft lamp-like pools [{ x, y, r, gain }] in scene units, on the subject plane
//   flicker    { amount ≤ 0.12 stops, rate ≤ 4 Hz }: a candle or lamp that breathes, never a strobe
//   back       { gain, width, silhouette }: light from behind the subject
//   dapple     { pattern: 'leaves' | 'window', scale, gain, drift, z }: shadow of leaves or panes over the light
//   vignette   0 … 0.5: the edges darken a little
//
// A light key may carry flash: { gain ≤ 2 stops, dur 0.05–0.2 s, double? }: one lightning flash at the key's
// anchor, which returns to the light before it. It is an event (`lightning`) and counts as a sting.
import { resolveAnchor } from './anchors.js';
import { noise1 } from './random.js';
import { evalKeys } from './tracks.js';

/** Light that changes nothing. */
export const NEUTRAL = Object.freeze({
  warmth: 0,
  exposure: 0,
  dir: 205,
  elevation: 18,
  relief: null,
  pools: [],
  flicker: { amount: 0, rate: 0 },
  back: { gain: 0, width: 0, silhouette: 0 },
  dapple: { pattern: 'leaves', scale: 1, gain: 0, drift: 0, z: 1 },
  vignette: 0,
});

const MAX_FLICKER = 0.12;
const MAX_FLICKER_RATE = 4;

/** Check what a light key may hold, naming the shot. */
export function checkLightKey(key, shotId) {
  const where = `shot ${shotId}: light key at '${key.at}'`;
  if (key.pools && (!Array.isArray(key.pools) || key.pools.length > 4)) throw new Error(`${where}: pools must be a list of at most 4`);
  if (key.flicker) {
    if (key.flicker.amount > MAX_FLICKER) throw new Error(`${where}: flicker amount is at most ${MAX_FLICKER} stops`);
    if (key.flicker.rate > MAX_FLICKER_RATE) throw new Error(`${where}: flicker rate is at most ${MAX_FLICKER_RATE} Hz`);
  }
  if (key.vignette !== undefined && !(key.vignette >= 0 && key.vignette <= 0.5)) throw new Error(`${where}: vignette is 0 to 0.5`);
  if (key.flash) {
    const { gain, dur } = key.flash;
    if (!(gain > 0 && gain <= 2)) throw new Error(`${where}: a flash gains more than 0 and at most 2 stops`);
    if (!(dur >= 0.05 && dur <= 0.2)) throw new Error(`${where}: a flash lasts 0.05 to 0.2 s`);
  }
}

// The brightness of one flash at time `since` after it starts: a fast rise, a hold, a quick fall.
function flashShape(since, dur) {
  if (since < 0) return 0;
  if (since < 0.012) return since / 0.012;
  if (since < dur) return 1;
  const fall = (since - dur) / 0.06;
  return fall >= 1 ? 0 : 1 - fall;
}

/**
 * The flashes in a list of light keys: [{ t, gain, dur, double }] in film time.
 */
export function flashesOf(keys, timeline) {
  return (keys ?? [])
    .filter((key) => key.flash)
    .map((key) => ({ t: resolveAnchor(key.at, timeline), ...key.flash }));
}

/**
 * The light of a shot at film time t.
 * @param {object[] | undefined} keys
 * @param {number} t
 * @param {object} timeline
 * @param {string} shotId
 * @returns {object} the state above, plus flash (extra stops now), flicker (stops now), moving and why
 */
export function lightAt(keys, t, timeline, shotId) {
  const v = evalKeys(keys, t, timeline, NEUTRAL);
  const state = { ...NEUTRAL, ...v };
  delete state._moving;
  delete state._key;
  let flash = 0;
  for (const f of flashesOf(keys, timeline)) {
    flash += f.gain * flashShape(t - f.t, f.dur);
    if (f.double) flash += 0.55 * f.gain * flashShape(t - f.t - 0.2, f.dur * 0.7);
  }
  const flicker = state.flicker?.amount > 0 && state.flicker.rate > 0
    ? state.flicker.amount * (0.65 * noise1(t, 1 / state.flicker.rate, 'flicker', shotId) + 0.35 * noise1(t, 0.43 / state.flicker.rate, 'flicker2', shotId))
    : 0;
  return { ...state, flash, flickerNow: flicker, moving: v._moving, why: v._key?.why ?? null };
}
