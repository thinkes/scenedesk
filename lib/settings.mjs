// Settings: what a film does by default, and how the layers that can change it are combined.
//
// A film's settings are made from five layers, each one winning over those before it:
//
//     defaults < style < profile < film < instruction
//
// That is the precedence of the design (§6.2): the instruction of the moment, then what the film has
// confirmed (its film.json), then the profile, then the style, then the defaults.
import { readFileSync } from 'node:fs';

/** The formats a film can be made in. engine/presets.json describes each of them. */
export const PRESETS = Object.freeze(['16:9', '9:16', '1:1']);

/** Film genres: each carries its own default directing & check thresholds, overridable by style/profile/film. */
export const GENRES = Object.freeze(['explainer', 'commercial', 'cinema', 'documentary']);

/** Per-genre default pauses (seconds): tighter in commercials, unhurried in cinema, 2 s tail in explainers. */
export const GENRE_GAPS = deepFreeze({
  explainer: { lead: 0.5, line: 0.25, chapter: 0.8, tail: 2.0 },
  commercial: { lead: 0.3, line: 0.15, chapter: 0.4, tail: 2.2 },
  cinema: { lead: 0.8, line: 0.8, chapter: 1.5, tail: 3.5 },
  documentary: { lead: 0.6, line: 0.45, chapter: 1.0, tail: 2.5 },
});

/** Per-genre default music ducking depth (dB) under spoken narration. */
export const GENRE_MUSIC_DUCK = deepFreeze({
  explainer: -12,
  commercial: -9,
  cinema: -10,
  documentary: -12,
});

/** Per-genre check threshold defaults. Explainer matches Phase 1–2 ceilings plus an 8 s hook warning. */
export const GENRE_CHECKS = deepFreeze({
  explainer: {
    hook: { maxSeconds: 8, warn: true },
    stillness: { maxSeconds: 6 },
    transitions: { perMinute: 2 },
    camera: { maxPanShare: 1 / 7 },
    framing: { minRatio: 1.4 },
  },
  commercial: {
    hook: { maxSeconds: 3.5 },
    stillness: { maxSeconds: 3 },
    transitions: { perMinute: 15 },
    camera: { maxPanShare: 0.45 },
    framing: { minRatio: 1.25 },
  },
  cinema: {
    stillness: { maxSeconds: 10 },
    transitions: { perMinute: 3 },
    camera: { maxPanShare: 0.25 },
    framing: { minRatio: 1.3 },
  },
  documentary: {
    hook: { maxSeconds: 6 },
    stillness: { maxSeconds: 8 },
    transitions: { perMinute: 2.5 },
    camera: { maxPanShare: 0.2 },
    framing: { minRatio: 1.35 },
  },
});

/** Return the settings layer contributed by a genre name. */
export function genreLayer(genre) {
  if (!genre || !Object.hasOwn(GENRE_CHECKS, genre)) return {};
  return {
    genre,
    gaps: GENRE_GAPS[genre],
    sound: { music: { duck: GENRE_MUSIC_DUCK[genre] } },
    checks: GENRE_CHECKS[genre],
  };
}

/** A language code: a lower-case language, then optional subtags (en, zh, zh-CN, pt-BR). */
export const LANGUAGE = /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/;

/**
 * What a film does when no layer says otherwise. Frozen all the way down: resolveSettings() copies it, so a
 * film's settings can be changed without changing what the next film starts from.
 */
export const DEFAULTS = deepFreeze({
  // one-sentence mode: the film is made through to delivery without stopping at the gates, spending only
  // within a budget the user has set; a profile may choose 'gated' (§6.1)
  mode: 'express',
  gaps: { lead: 0.5, line: 0.25, chapter: 0.8, tail: 1.0 },
  loudness: { integrated: -14, truePeak: -1 },
  budget: { images: 10, voice: 3, currency: 'USD' },
  subtitles: { burnIn: false },
});

function deepFreeze(value) {
  for (const member of Object.values(value)) if (member !== null && typeof member === 'object') deepFreeze(member);
  return Object.freeze(value);
}

/**
 * Combine the layers into one settings object.
 *
 * Plain objects merge key by key, all the way down. Anything else that a later layer holds (a number, a
 * string, `null`, a list) replaces what an earlier layer held. A list is never merged with another one: two
 * lists of gates or formats are not a longer list. A layer says nothing about a key by leaving it out or
 * setting it to `undefined`. A layer that is `null` or `undefined` is skipped. The result shares nothing with
 * the layers.
 * @param {{ defaults?: object, style?: object, profile?: object, film?: object, instruction?: object }} layers
 *   `defaults` is DEFAULTS when it is left out
 * @returns {object}
 */
export function resolveSettings({ defaults = DEFAULTS, style, profile, film, instruction } = {}) {
  return Object.entries({ defaults, style, profile, film, instruction }).reduce((settings, [name, layer]) => {
    if (layer === undefined || layer === null) return settings;
    if (!isPlain(layer)) throw new TypeError(`resolveSettings: the ${name} layer must be an object`);
    return mergeInto(settings, clone(layer));
  }, {});
}

const isPlain = (value) => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
};

// Lists and plain objects are copied all the way down; everything else is a value that cannot be changed.
function clone(value) {
  if (Array.isArray(value)) return value.map(clone);
  if (isPlain(value)) return Object.fromEntries(Object.entries(value).map(([key, member]) => [key, clone(member)]));
  return value;
}

// Both arguments are copies that are only used here, so `target` can be changed in place.
function mergeInto(target, layer) {
  for (const [key, value] of Object.entries(layer)) {
    if (value === undefined) continue;
    const earlier = Object.hasOwn(target, key) ? target[key] : undefined;
    // defineProperty, so that a key called __proto__ becomes an entry rather than the target's prototype
    Object.defineProperty(target, key, {
      value: isPlain(earlier) && isPlain(value) ? mergeInto(earlier, value) : value,
      enumerable: true,
      writable: true,
      configurable: true,
    });
  }
  return target;
}

/**
 * Read a JSON file whose top level must be an object, which is what the files that hold settings are (a
 * profile's profile.json, a film's film.json, a style's style.json). The Error names the file and says what is
 * wrong with it; for a file that is not JSON that is the parser's own message.
 * @param {string} file
 * @returns {Record<string, unknown>}
 */
export function readJsonObject(file) {
  let source;
  try {
    source = readFileSync(file, 'utf8');
  } catch (err) {
    throw new Error(`cannot read ${file} (${err.code})`);
  }
  let json;
  try {
    json = JSON.parse(source);
  } catch (err) {
    throw new Error(`${file} is not valid JSON: ${err.message}`);
  }
  if (!isPlain(json)) throw new Error(`${file} must hold a JSON object`);
  return json;
}
