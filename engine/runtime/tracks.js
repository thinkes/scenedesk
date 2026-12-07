// Keys and easing: how camera, light, time and atmosphere values change through a shot (§6.14). Pure; runs in
// Node and in the page.
//
// A key is { at: anchor, ...values, ease?, why?, follow? }. Values reach a key's values at its anchor; between
// two keys they follow the later key's ease (default inOut). Before the first key and after the last, values
// hold. A key may leave values out: they carry over from the key before it.
//
// Every key whose values differ from the key before it must say why (the reason the viewer is shown this).
import { resolveAnchor } from './anchors.js';

const clamp01 = (p) => (p <= 0 ? 0 : p >= 1 ? 1 : p);

// The critically damped response 1 − (1 + ωt)e^(−ωt), scaled to reach 1 exactly at t = 1. With ω = 9.3 it is
// within 0.1 % of the target before scaling, and it never overshoots.
const SETTLE_OMEGA = 9.3;
const SETTLE_END = 1 - (1 + SETTLE_OMEGA) * Math.exp(-SETTLE_OMEGA);

/** The easing curves keys may use. */
export const EASES = ['linear', 'inOut', 'sine', 'in', 'out', 'settle', 'step'];

/**
 * An easing curve at progress p (clamped to [0, 1]).
 * @param {'linear' | 'inOut' | 'sine' | 'in' | 'out' | 'settle' | 'step'} name
 *   sine eases in and out more gently than inOut: its fastest moment is 1.57 times its average speed, not 3,
 *   which is what a long pan needs to stay within the pan-speed rule
 * @param {number} p
 */
export function ease(name, p) {
  const x = clamp01(p);
  switch (name ?? 'inOut') {
    case 'linear':
      return x;
    case 'inOut':
      return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
    case 'sine':
      return 0.5 - 0.5 * Math.cos(Math.PI * x);
    case 'in':
      return x * x * x;
    case 'out':
      return 1 - (1 - x) ** 3;
    case 'settle':
      return (1 - (1 + SETTLE_OMEGA * x) * Math.exp(-SETTLE_OMEGA * x)) / SETTLE_END;
    case 'step':
      return x >= 1 ? 1 : 0;
    default:
      throw new Error(`unknown ease '${name}'; use ${EASES.join(', ')}`);
  }
}

const META = new Set(['at', 'ease', 'why', 'follow', 'flash']);
const isPlain = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

// The values a key sets, without its metadata.
function valuesOf(key) {
  const out = {};
  for (const [name, value] of Object.entries(key)) if (!META.has(name)) out[name] = value;
  return out;
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Linear interpolation of numbers, and of objects and lists member by member. Anything else steps at e = 1.
export function mix(a, b, e) {
  if (typeof a === 'number' && typeof b === 'number') return a + (b - a) * e;
  if (Array.isArray(a) && Array.isArray(b) && a.length === b.length) return a.map((v, i) => mix(v, b[i], e));
  if (isPlain(a) && isPlain(b)) {
    const out = { ...a };
    for (const name of Object.keys(b)) out[name] = name in a ? mix(a[name], b[name], e) : b[name];
    return out;
  }
  return e >= 1 ? b : a;
}

/**
 * Keys with every key's values filled in from the keys before it, and their times resolved.
 * @param {object[]} keys
 * @param {object} timeline
 * @param {object} [base] values that hold before the first key sets them
 */
export function resolveKeys(keys, timeline, base = {}) {
  let carried = { ...base };
  return (keys ?? []).map((key) => {
    carried = { ...carried, ...valuesOf(key) };
    return { key, time: resolveAnchor(key.at, timeline), values: carried };
  });
}

/**
 * The values at film time t.
 * @param {object[]} keys
 * @param {number} t
 * @param {object} timeline
 * @param {object} [base]
 * @returns {object} the values, plus `_moving` (true between two keys whose values differ) and `_key`, the key
 *   being approached (or held)
 */
export function evalKeys(keys, t, timeline, base = {}) {
  const resolved = Array.isArray(keys) && keys[0]?.time !== undefined ? keys : resolveKeys(keys, timeline, base);
  if (resolved.length === 0) return { ...base, _moving: false, _key: null };
  if (t <= resolved[0].time) return { ...resolved[0].values, _moving: false, _key: resolved[0].key };
  for (let i = 1; i < resolved.length; i++) {
    const to = resolved[i];
    if (t >= to.time) continue;
    const from = resolved[i - 1];
    const span = to.time - from.time;
    const e = span <= 0 ? 1 : ease(to.key.ease ?? 'inOut', (t - from.time) / span);
    const values = mix(from.values, to.values, e);
    return { ...values, _moving: !same(from.values, to.values), _key: to.key };
  }
  const last = resolved.at(-1);
  return { ...last.values, _moving: false, _key: last.key };
}

/**
 * Check a list of keys, throwing an Error that names the shot and the key's anchor:
 *  - anchors in time order (when a timeline is given);
 *  - every key whose values differ from the key before it has a non-empty `why`;
 *  - eases are known; `step` is used only by a time key whose rate goes to or from 0;
 *  - time rates lie in [0, 8].
 * @param {object[]} keys
 * @param {'camera' | 'light' | 'time' | 'atmosphere'} kind
 * @param {string} shotId
 * @param {object} [timeline]
 */
export function validateKeys(keys, kind, shotId, timeline) {
  if (keys === undefined || keys === null) return;
  if (!Array.isArray(keys)) throw new Error(`shot ${shotId}: ${kind} keys must be a list`);
  let previous;
  let previousTime = -Infinity;
  keys.forEach((key, i) => {
    const where = `shot ${shotId}: ${kind} key ${i + 1} at '${key?.at}'`;
    if (!isPlain(key) || key.at === undefined) throw new Error(`shot ${shotId}: ${kind} key ${i + 1} needs an 'at' anchor`);
    if (key.ease !== undefined && !EASES.includes(key.ease)) throw new Error(`${where}: unknown ease '${key.ease}'`);
    if (timeline) {
      const time = resolveAnchor(key.at, timeline);
      if (time < previousTime) throw new Error(`${where} comes before the key before it`);
      previousTime = time;
    }
    const values = { ...(previous ?? {}), ...valuesOf(key) };
    if (kind === 'time') {
      if (typeof values.rate !== 'number' || !(values.rate >= 0 && values.rate <= 8)) {
        throw new Error(`${where}: rate must be a number from 0 (a freeze) to 8`);
      }
      if (key.ease === 'step' && !(values.rate === 0 || previous?.rate === 0)) {
        throw new Error(`${where}: ease 'step' is only for a freeze starting or ending (rate to or from 0)`);
      }
    } else if (key.ease === 'step') {
      throw new Error(`${where}: ease 'step' is only for time keys`);
    }
    // The first key sets where a camera or the light starts, which needs no reason. A first time key that is not
    // normal speed is a change, and the first atmosphere key is the weather itself: both say why.
    const firstChanges = kind === 'atmosphere' || (kind === 'time' && values.rate !== 1);
    const changes = previous === undefined ? firstChanges : !same(previous, values);
    const flashes = key.flash !== undefined;
    if ((changes || flashes) && (typeof key.why !== 'string' || key.why.trim() === '')) {
      throw new Error(`${where} changes the ${kind} without a why: say what it tells the viewer`);
    }
    previous = values;
  });
}
