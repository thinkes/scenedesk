// Private profiles: a channel's own way of making films. A profile is a folder, <user data>/profiles/<name>/,
// and never part of the repository. No film and no repository receives a copy of it: a film names its profile
// in film.json and reads it from where it lives. The repository ships one fictional example,
// examples/profiles/demo-channel.
//
// profile.json holds some of these keys, all optional. Anything else is refused, so a misspelt key does not
// pass as a setting that does nothing:
//
//   language    the language of the channel's films: en, zh, zh-CN
//   voice       { provider, voice, settings }: who narrates, in `language`. A film in another language does not
//               take it. `settings` goes to the provider as it is.
//   presets     the formats the channel publishes in: 16:9, 9:16, 1:1
//   safeAreas   per format, margins { top, bottom, left, right } as a share of the frame, replacing its own
//   loudness    { integrated, truePeak }: the target in LUFS and the ceiling in dBTP
//   fonts       the channel's fonts, an object that the font code reads
//   music       { policy }: what music may be used
//   gates       [{ name, description }]: gates the channel adds to the four every film has
//   checks      { <check>: { <threshold>: value } }: thresholds for the checks
//   subtitles   { burnIn, maxChars }: whether they are drawn into the picture, and the longest line, as one
//               number or per language ({ en: 38 })
//   cards       { title, end }: shot modules in the profile folder that open and close every film
//   labels      { aiGenerated }: the line that says the pictures are AI-made
//   gaps        { lead, line, chapter, tail }: the pauses of the timeline, in seconds
//   mode        'express' (one-sentence mode: no stops at the gates, spending within the budget) or 'gated'
//   budget      { voice, images, currency }: what one film may spend; the user's own decision, so the example
//               profile leaves it out and the first one-sentence film asks for it
//
// Files that profile.json points at must be there. The lexicon (lexicon.json) is not named in profile.json;
// the voice code reads it from the folder.
import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { GATE_NAME } from './gates.mjs';
import { home } from './home.mjs';
import { GENRES, LANGUAGE, PRESETS, readJsonObject } from './settings.mjs';

/**
 * @typedef {object} Profile
 * @property {string} name the folder's name, which is how a film names it
 * @property {string} dir the profile's folder, absolute
 * @property {object} json profile.json, checked
 */

// ---------------------------------------------------------------- checking profile.json
//
// A check is a function (value, at) that throws an Error naming `at`, the dotted path of the value, when the
// value will not do. The message says what kind of value it is, and never what it holds: a secret that was
// pasted into the wrong key must not end up in an error. (A key's own name, and the path of a card, are the
// two things a message does repeat, because there is no fixing the profile without them.)

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const kind = (value) => {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'an array';
  return isObject(value) ? 'an object' : `a ${typeof value}`;
};
const wrong = (at, expected, value) => new Error(`${at} must be ${expected}, not ${kind(value)}`);

const anyObject = (value, at) => {
  if (!isObject(value)) throw wrong(at, 'an object', value);
};

const flag = (value, at) => {
  if (typeof value !== 'boolean') throw wrong(at, 'true or false', value);
};

const text = (value, at) => {
  if (typeof value !== 'string') throw wrong(at, 'a string', value);
  if (value.trim() === '') throw new Error(`${at} must not be empty`);
};

const language = (value, at) => {
  const expected = 'a language code such as en or zh-CN';
  if (typeof value !== 'string') throw wrong(at, expected, value);
  if (!LANGUAGE.test(value)) throw new Error(`${at} must be ${expected}`);
};

const gateName = (value, at) => {
  if (typeof value !== 'string') throw wrong(at, 'a gate name', value);
  if (!GATE_NAME.test(value)) throw new Error(`${at} must be a gate name: letters, digits, dots and hyphens`);
};

const number = (what, ok) => (value, at) => {
  if (typeof value !== 'number' || !Number.isFinite(value)) throw wrong(at, what, value);
  if (!ok(value)) throw new Error(`${at} must be ${what}`);
};

const oneOf = (allowed) => (value, at) => {
  if (!allowed.includes(value)) throw new Error(`${at} must be one of ${allowed.join(', ')}`);
};

// An array whose members each pass `member`. `unique` turns a member into what must not appear twice.
const listOf = (member, { nonEmpty = false, unique } = {}) => (value, at) => {
  if (!Array.isArray(value)) throw wrong(at, 'an array', value);
  if (nonEmpty && value.length === 0) throw new Error(`${at} must not be empty`);
  const seen = new Set();
  value.forEach((entry, i) => {
    member(entry, `${at}[${i}]`);
    if (unique === undefined) return;
    const key = unique(entry);
    if (seen.has(key)) throw new Error(`${at} lists '${key}' twice`);
    seen.add(key);
  });
};

// An object with only these keys, each checked by its own function.
const object = (fields, { required = [] } = {}) => (value, at) => {
  if (!isObject(value)) throw wrong(at, 'an object', value);
  const path = (key) => (at === '' ? key : `${at}.${key}`);
  for (const [key, member] of Object.entries(value)) {
    if (!Object.hasOwn(fields, key)) {
      throw new Error(`unknown key '${path(key)}' (known: ${Object.keys(fields).join(', ')})`);
    }
    fields[key](member, path(key));
  }
  for (const key of required) if (!Object.hasOwn(value, key)) throw new Error(`${path(key)} is required`);
};

const seconds = number('a number of seconds, 0 or more', (v) => v >= 0);
const amount = number('an amount of money, 0 or more', (v) => v >= 0);
const share = number('a number from 0 to less than 0.5 (a share of the frame)', (v) => v >= 0 && v < 0.5);
const characters = number('a whole number of characters, 1 or more', (v) => Number.isInteger(v) && v >= 1);
const margins = object({ top: share, bottom: share, left: share, right: share });

// One limit for every language, or one for each: { en: 38, zh: 16 }.
const maxChars = (value, at) => {
  if (!isObject(value)) {
    characters(value, at);
    return;
  }
  for (const [code, limit] of Object.entries(value)) {
    if (!LANGUAGE.test(code)) {
      throw new Error(`unknown key '${at}.${code}' (a limit is named for a language code such as en or zh-CN)`);
    }
    characters(limit, `${at}.${code}`);
  }
};

// What each check is called, then what its thresholds are called: the checks define those.
const checks = (value, at) => {
  anyObject(value, at);
  for (const [name, thresholds] of Object.entries(value)) anyObject(thresholds, `${at}.${name}`);
};

const FIELDS = {
  language,
  voice: object({ provider: text, voice: text, settings: anyObject }, { required: ['provider'] }),
  presets: listOf(oneOf(PRESETS), { nonEmpty: true, unique: String }),
  safeAreas: object(Object.fromEntries(PRESETS.map((preset) => [preset, margins]))),
  loudness: object({
    integrated: number('a loudness in LUFS, 0 or below', (v) => v <= 0),
    truePeak: number('a peak level in dBTP, 0 or below', (v) => v <= 0),
  }),
  fonts: anyObject,
  music: object({ policy: text }),
  gates: listOf(object({ name: gateName, description: text }, { required: ['name'] }), { unique: (gate) => gate.name }),
  checks,
  subtitles: object({ burnIn: flag, maxChars }),
  cards: object({ title: text, end: text }),
  labels: object({ aiGenerated: text }),
  gaps: object({ lead: seconds, line: seconds, chapter: seconds, tail: seconds }),
  mode: oneOf(['express', 'gated']),
  budget: object({ voice: amount, images: amount, currency: text }),
  genre: oneOf(GENRES),
};

/** The keys a profile.json may hold. */
export const PROFILE_KEYS = Object.keys(FIELDS);

const checkProfile = object(FIELDS);

// A card is a file that lives in the profile folder: the film loads it from there, and the folder is where
// it is kept. A path that leaves the folder would let a profile name any file on the machine.
function checkCards(dir, cards = {}) {
  for (const [slot, path] of Object.entries(cards)) {
    const at = `cards.${slot}`;
    const inside = relative(dir, resolve(dir, path));
    if (isAbsolute(path) || isAbsolute(inside) || inside === '' || inside === '..' || inside.startsWith(`..${sep}`)) {
      throw new Error(`${at} must be a path inside the profile folder`);
    }
    let isFile = false;
    try {
      isFile = statSync(join(dir, path)).isFile();
    } catch {
      // not there
    }
    if (!isFile) throw new Error(`${at} points to '${path}', which is not a file in the profile folder`);
  }
}

// ---------------------------------------------------------------- loading

/**
 * Load a profile from `<user data>/profiles/<name>/` and check it. Everything wrong with it is an Error whose
 * message names the profile and the key.
 * @param {string} name the folder's name
 * @returns {Profile}
 */
export function loadProfile(name) {
  if (typeof name !== 'string' || name === '' || name.startsWith('.') || /[\\/\0]/.test(name)) {
    throw new Error(`invalid profile name '${name}'; use the name of a folder in ${home().profiles}`);
  }
  const dir = join(home().profiles, name);
  if (!existsSync(dir)) {
    const names = listProfiles();
    throw new Error(
      `profile '${name}' not found in ${home().profiles}; ` +
        (names.length > 0
          ? `available: ${names.join(', ')}`
          : 'none are installed (the demo profile is examples/profiles/demo-channel in the library)'),
    );
  }
  const file = join(dir, 'profile.json');
  if (!existsSync(file)) throw new Error(`profile '${name}' has no profile.json in ${dir}`);

  try {
    const json = readJsonObject(file);
    checkProfile(json, '');
    checkCards(dir, json.cards);
    return { name, dir, json };
  } catch (err) {
    throw new Error(`profile '${name}': ${err.message}`, { cause: err });
  }
}

/** List installed profile names under `<user data>/profiles`. */
export function listProfiles() {
  try {
    return readdirSync(home().profiles)
      .filter((name) => existsSync(join(home().profiles, name, 'profile.json')))
      .sort();
  } catch {
    return [];
  }
}

const DEFAULT_TITLE_CARD = `// Opening title card for this profile. Drawn through the active style's kit.
export function draw(f) {
  const { w, h } = f.size;
  const s = Math.min(w, h) / 1080;
  f.kit.text('card-title', f.title ?? '', { x: w / 2, y: h * 0.48, size: 72 * s, role: 'title', align: 'center', p: f.between(0.1, 0.7), reveal: 'write' });
}
`;

const DEFAULT_END_CARD = `// Closing end card for this profile. Drawn through the active style's kit.
export function draw(f) {
  const { w, h } = f.size;
  const s = Math.min(w, h) / 1080;
  f.kit.text('card-end', f.title ?? '', { x: w / 2, y: h * 0.46, size: 64 * s, role: 'title', align: 'center' });
  if (f.labels?.aiGenerated) {
    f.kit.text('card-end-label', f.labels.aiGenerated, { x: w / 2, y: h * 0.82, size: 28 * s, role: 'label', align: 'center' });
  }
}
`;

/**
 * Create a private channel profile under `<user data>/profiles/<name>/` and validate it by loading it back.
 * @param {string} name
 * @param {{ language?: string, genre?: string, presets?: string[], mode?: 'express'|'gated', burnIn?: boolean, hookMaxSeconds?: number, cards?: boolean, force?: boolean }} [options]
 * @returns {Profile}
 */
export function initProfile(name, options = {}) {
  if (typeof name !== 'string' || !/^[a-z0-9][a-z0-9-]*$/.test(name)) {
    throw new Error(`invalid profile name '${name}'; use lower-case letters, digits and hyphens`);
  }
  const dir = join(home().profiles, name);
  if (existsSync(dir) && !options.force) {
    throw new Error(`profile '${name}' already exists in ${dir} (pass --force to overwrite)`);
  }
  const json = {};
  if (options.language) json.language = options.language;
  if (options.genre) json.genre = options.genre;
  if (options.presets?.length) json.presets = options.presets;
  if (options.mode) json.mode = options.mode;
  if (options.burnIn !== undefined) json.subtitles = { burnIn: Boolean(options.burnIn) };
  if (options.hookMaxSeconds !== undefined) json.checks = { hook: { maxSeconds: options.hookMaxSeconds } };
  if (options.cards) json.cards = { title: 'cards/title.js', end: 'cards/end.js' };

  checkProfile(json, '');
  mkdirSync(dir, { recursive: true });
  if (options.cards) {
    mkdirSync(join(dir, 'cards'), { recursive: true });
    writeFileSync(join(dir, 'cards', 'title.js'), DEFAULT_TITLE_CARD);
    writeFileSync(join(dir, 'cards', 'end.js'), DEFAULT_END_CARD);
  }
  const lexFile = join(dir, 'lexicon.json');
  if (!existsSync(lexFile)) writeFileSync(lexFile, `${JSON.stringify({ entries: [] }, null, 2)}\n`);
  writeFileSync(join(dir, 'profile.json'), `${JSON.stringify(json, null, 2)}\n`);
  return loadProfile(name);
}
