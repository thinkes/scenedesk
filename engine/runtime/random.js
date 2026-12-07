// Keyed random numbers. Runs in Node and in the page and gives the same numbers in both.
//
// render(t) must be a pure function of t (§6.7), so nothing drawn may depend on how often a generator was
// called before. Instead a value is named by keys: rand('s03', 'reed', 7) is the same number every time, in
// every process, for the same film seed. The keys are joined with NUL, hashed with 32-bit FNV-1a over their
// UTF-8 bytes together with the seed, and the hash takes one mulberry32 step.

// FNV-1a over the UTF-8 bytes of a string, without allocating for plain ASCII.
function fnv1a(text) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    let code = text.charCodeAt(i);
    if (code < 0x80) {
      hash = Math.imul(hash ^ code, 0x01000193);
      continue;
    }
    // a surrogate pair is one code point
    if (code >= 0xd800 && code <= 0xdbff && i + 1 < text.length) {
      const low = text.charCodeAt(i + 1);
      if (low >= 0xdc00 && low <= 0xdfff) {
        code = 0x10000 + ((code - 0xd800) << 10) + (low - 0xdc00);
        i++;
      }
    }
    const bytes =
      code < 0x800
        ? [0xc0 | (code >> 6), 0x80 | (code & 63)]
        : code < 0x10000
          ? [0xe0 | (code >> 12), 0x80 | ((code >> 6) & 63), 0x80 | (code & 63)]
          : [0xf0 | (code >> 18), 0x80 | ((code >> 12) & 63), 0x80 | ((code >> 6) & 63), 0x80 | (code & 63)];
    for (const byte of bytes) hash = Math.imul(hash ^ byte, 0x01000193);
  }
  return hash >>> 0;
}

// One mulberry32 step from a state: [value in [0, 1), next state].
function step(state) {
  const next = (state + 0x6d2b79f5) >>> 0;
  let x = next;
  x = Math.imul(x ^ (x >>> 15), x | 1);
  x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
  return [((x ^ (x >>> 14)) >>> 0) / 4294967296, next];
}

const keyText = (seed, keys) => `${seed >>> 0}\0${keys.join('\0')}`;

/** The film seed the page was opened with, or 0 (in Node, unless a test sets globalThis.__scenedesk). */
export const filmSeed = () => (globalThis.__scenedesk?.seed ?? 0) >>> 0;

/**
 * A number in [0, 1) named by `keys`, for a given seed.
 * @param {number} seed
 * @param {...(string | number)} keys
 */
export function randSeeded(seed, ...keys) {
  return step(fnv1a(keyText(seed, keys)))[0];
}

/**
 * A number in [0, 1) named by `keys`, for the film's seed.
 * @param {...(string | number)} keys
 */
export function rand(...keys) {
  return randSeeded(filmSeed(), ...keys);
}

/**
 * A small generator named by `keys`: the same keys give the same sequence. Use it inside one element, where
 * one name gives several numbers (a stroke's bristles, a particle's path).
 * @param {...(string | number)} keys
 */
export function rng(...keys) {
  return rngSeeded(filmSeed(), ...keys);
}

/**
 * rng() for a given seed.
 * @param {number} seed
 * @param {...(string | number)} keys
 */
export function rngSeeded(seed, ...keys) {
  let state = fnv1a(keyText(seed, keys));
  const next = () => {
    const [value, after] = step(state);
    state = after;
    return value;
  };
  return {
    next,
    /** A number in [a, b). */
    range: (a, b) => a + (b - a) * next(),
    /** A whole number from a to b, both included. */
    int: (a, b) => a + Math.floor((b - a + 1) * next()),
    /** One member of a list. */
    pick: (list) => list[Math.floor(list.length * next())],
    /** A number near 0 with spread 1 (the sum of three uniforms, centred). */
    normal: () => next() + next() + next() - 1.5,
  };
}

/**
 * Smooth keyed noise in [-1, 1] along one axis: value noise with a cubic blend between keyed points one
 * `period` apart. The same keys and x always give the same value.
 * @param {number} x
 * @param {number} period
 * @param {...(string | number)} keys
 */
export function noise1(x, period, ...keys) {
  const u = x / period;
  const i = Math.floor(u);
  const f = u - i;
  const a = rand(...keys, i) * 2 - 1;
  const b = rand(...keys, i + 1) * 2 - 1;
  const s = f * f * (3 - 2 * f);
  return a + (b - a) * s;
}

export { fnv1a };
