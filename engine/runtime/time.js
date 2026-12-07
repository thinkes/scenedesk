// Keyed time: a shot's own clock for slow motion, time-lapse and freeze (§6.14). Pure; runs in Node and in
// the page.
//
// Time keys { at, rate, ease?, why } give the rate of the shot's clock against film time, from 0 (a freeze)
// to 8. The clock is the integral of the rate from the shot's start, taken with a fixed step so the same film
// time gives the same clock in every process. The voice, the camera and the light keep film time; the shot's
// drawing, its atmosphere and its cues follow the clock, and cues map back to film time (clockToFilm), so
// foley stays in sync.
import { evalKeys, resolveKeys } from './tracks.js';

const STEP = 1 / 480; // seconds of film time per integration step

// The integral of the rate, cached per key list at whole steps from the shot's start.
const cache = new WeakMap();

function table(keys, start, timeline) {
  let entry = cache.get(keys);
  if (!entry || entry.start !== start || entry.timeline !== timeline) {
    entry = { start, timeline, resolved: resolveKeys(keys, timeline, { rate: 1 }), sums: [0] };
    cache.set(keys, entry);
  }
  return entry;
}

const rateAt = (entry, t) => evalKeys(entry.resolved, t, entry.timeline, { rate: 1 }).rate;

// The clock after n whole steps.
function sumTo(entry, n) {
  const { sums, start } = entry;
  for (let i = sums.length; i <= n; i++) {
    const mid = start + (i - 0.5) * STEP;
    sums.push(sums[i - 1] + rateAt(entry, mid) * STEP);
  }
  return sums[n];
}

/**
 * The shot's clock at film time t: seconds of shot time since the shot began. Without time keys it is t − start.
 * @param {object[] | undefined} keys
 * @param {{ start: number }} shot
 * @param {number} t
 * @param {object} timeline
 */
export function shotClock(keys, shot, t, timeline) {
  const since = t - shot.start;
  if (!keys || keys.length === 0) return since;
  if (since <= 0) return since * rateAt(table(keys, shot.start, timeline), shot.start);
  const entry = table(keys, shot.start, timeline);
  const n = Math.floor(since / STEP + 1e-9);
  const rest = since - n * STEP;
  const partial = rest > 0 ? rateAt(entry, shot.start + n * STEP + rest / 2) * rest : 0;
  return sumTo(entry, n) + partial;
}

/**
 * The first film time at which the shot's clock reaches c.
 * @param {object[] | undefined} keys
 * @param {{ start: number, end: number }} shot
 * @param {number} c
 * @param {object} timeline
 */
export function clockToFilm(keys, shot, c, timeline) {
  if (!keys || keys.length === 0) return shot.start + c;
  if (c <= 0) return shot.start + c;
  let lo = shot.start;
  let hi = Math.max(shot.end, shot.start + 1);
  // the clock can run slower than film time, so look past the end if the shot's clock has not got there
  for (let i = 0; i < 40 && shotClock(keys, shot, hi, timeline) < c; i++) hi = shot.start + (hi - shot.start) * 2;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (shotClock(keys, shot, mid, timeline) < c) lo = mid;
    else hi = mid;
  }
  return Math.round(hi * 1e6) / 1e6;
}
