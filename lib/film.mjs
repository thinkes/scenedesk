// A film folder: making one (`scenedesk new`) and reading one back (`loadFilm`).
//
// A film is a folder of plain files. film.json holds what the film has confirmed: its name, style, profile,
// format, frame rate, seed and budget. The commands that come after `new` fill in the rest of the folder.
// The film names its style and its profile and holds no copy of either; loadFilm() finds them again and
// resolves every layer of settings into `film.settings` (lib/settings.mjs).
import { randomInt } from 'node:crypto';
import { existsSync, readdirSync } from 'node:fs';
import { chmod, cp, mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { basename, join, relative, resolve } from 'node:path';
import { home, libRoot } from './home.mjs';
import { loadProfile } from './profile.mjs';
import { DEFAULTS, GENRES, LANGUAGE, PRESETS, genreLayer, readJsonObject, resolveSettings } from './settings.mjs';

const DEFAULT_PRESET = '16:9';
const DEFAULT_LANGUAGE = 'en';
const STYLE_NAME = /^[a-z][a-z0-9-]*$/; // a folder in styles/, so it cannot lead anywhere else
const FILM_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/; // it becomes the file name of the film
const MADE = new Set(['film.json', 'script.json']); // made from their templates, not copied as they are

/**
 * @typedef {object} Film
 * @property {string} dir the film folder, absolute
 * @property {Record<string, any>} json film.json, as it is written
 * @property {Record<string, any>} settings every layer resolved: defaults, style, profile, film.json, and
 *   the instruction (none, here), the later one winning
 * @property {{ slug: string, dir: string, json: Record<string, any> }} style
 * @property {import('./profile.mjs').Profile | null} profile null when the film has none
 * @property {Record<string, any>} [script] script.json as it is written, when the folder has one
 * @property {Record<string, any>} [timeline] timeline.json as it is written, when the folder has one
 */

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const jsonText = (value) => `${JSON.stringify(value, null, 2)}\n`;

// ---------------------------------------------------------------- styles

function stylesIn(root) {
  try {
    return readdirSync(root).filter((name) => STYLE_NAME.test(name) && existsSync(join(root, name, 'style.json')));
  } catch {
    return [];
  }
}

export function listStyles(libDir = libRoot()) {
  const names = new Set([...stylesIn(join(libDir, 'styles')), ...stylesIn(home().styles)]);
  return [...names].sort();
}

export function listStyleInfos(libDir = libRoot()) {
  const userSet = new Set(stylesIn(home().styles));
  return listStyles(libDir).map((slug) => {
    const loaded = loadStyle(slug, libDir);
    return {
      slug,
      name: loaded.json.name,
      genre: loaded.json.genre ?? 'explainer',
      topics: Array.isArray(loaded.json.topics) ? loaded.json.topics : [],
      source: userSet.has(slug) ? 'user' : 'builtin',
      dir: loaded.dir,
    };
  });
}

// Styles live in <user data>/styles (user forks/custom styles, checked first) or <library>/styles (built-in).
// Only the metadata is read here; the style's code runs in the page.
export function loadStyle(slug, libDir = libRoot()) {
  const available = () => `available styles: ${listStyles(libDir).join(', ') || 'none'}`;
  if (slug === undefined || slug === null) throw new Error(`a style is required; ${available()}`);
  let dir;
  let source;
  if (typeof slug === 'string' && STYLE_NAME.test(slug)) {
    const userDir = join(home().styles, slug);
    const builtinDir = join(libDir, 'styles', slug);
    if (existsSync(join(userDir, 'style.json'))) {
      dir = userDir;
      source = 'user';
    } else if (existsSync(join(builtinDir, 'style.json'))) {
      dir = builtinDir;
      source = 'builtin';
    }
  }
  const file = dir && join(dir, 'style.json');
  if (file === undefined || !existsSync(file)) throw new Error(`unknown style '${slug}'; ${available()}`);
  const json = readJsonObject(file);
  if (json.slug !== slug || typeof json.name !== 'string' || json.name === '') {
    throw new Error(`${file} must say "slug": "${slug}" and give the style a "name"`);
  }
  return { slug, dir, json, source };
}

// ---------------------------------------------------------------- making a film

// The folder's name, as something that is fine in a file name. A name with no letter or digit in it, such as one
// in Chinese, becomes `film`.
const nameFrom = (folder) => folder.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'film';

// Whether the folder is there already (empty). A film is never made in a folder that has something in it.
async function checkFolder(root) {
  let entries;
  try {
    entries = await readdir(root);
  } catch (err) {
    if (err.code === 'ENOENT') return false;
    if (err.code === 'ENOTDIR') throw new Error(`${root} is not a folder`);
    throw err;
  }
  if (entries.length > 0) throw new Error(`${root} is not empty; a new film needs a folder that is new or empty`);
  return true;
}

// What a failed `new` made goes again, so that trying again is not stopped by the half it left behind.
async function undo(root, existed) {
  try {
    if (existed) {
      for (const entry of await readdir(root)) await rm(join(root, entry), { recursive: true, force: true });
    } else {
      await rm(root, { recursive: true, force: true });
    }
  } catch {
    // the error to report is the one that made the film fail
  }
}

// A profile's voice speaks the profile's language, so a film in another language does not take it. Its voice is
// `null`, which wins over the profile in resolveSettings(), and the voice step has to ask for one rather than
// use the wrong one. A profile that names no language fits every language.
function voiceFor(profile, language) {
  const { voice, language: spoken } = profile?.json ?? {};
  return voice !== undefined && (spoken === undefined || spoken === language) ? structuredClone(voice) : null;
}

/**
 * Make a film folder from the templates in cli/templates/film/. Its film.json names the style and the
 * profile, takes the profile's voice when the film is in the profile's language (otherwise its voice is null),
 * and holds a seed that is drawn now and kept, so that the film looks the same every time it is rendered. The
 * folder must be new or empty; nothing is made if anything is wrong. The profile is only named: none of its
 * content is copied, apart from that voice.
 * @param {string} dir
 * @param {object} options
 * @param {string} options.style a style in <library>/styles
 * @param {string} [options.profile] a profile in <user data>/profiles
 * @param {'16:9' | '9:16' | '1:1'} [options.preset] 16:9 when left out
 * @param {string} [options.lang] the language code; the profile's, else en, when left out
 * @param {string} [options.libDir] the library to read styles and templates from: the one that is running
 * @returns {Promise<Film>}
 */
export async function newFilm(
  dir,
  { style: styleName, profile: profileName, preset = DEFAULT_PRESET, lang, genre, libDir = libRoot() } = {},
) {
  const root = resolve(dir);
  const style = loadStyle(styleName, libDir);
  const profile = profileName === undefined || profileName === null ? null : loadProfile(profileName);
  if (!PRESETS.includes(preset)) throw new Error(`unknown preset '${preset}'; use one of ${PRESETS.join(', ')}`);
  if (genre !== undefined && !GENRES.includes(genre)) {
    throw new Error(`unknown genre '${genre}'; use one of ${GENRES.join(', ')}`);
  }
  const language = lang ?? profile?.json.language ?? DEFAULT_LANGUAGE;
  if (typeof language !== 'string' || !LANGUAGE.test(language)) {
    throw new Error(`'${language}' is not a language code; use one such as en or zh-CN`);
  }

  // film.json and script.json in the templates show every key and hold the values that all films start with
  const templates = join(libDir, 'cli', 'templates', 'film');
  const json = readJsonObject(join(templates, 'film.json'));
  const script = readJsonObject(join(templates, 'script.json'));
  const existed = await checkFolder(root);

  const folder = basename(root);
  // Precedence: explicit --genre > profile's genre > style's genre (default explainer).
  // When a profile names a genre, leave film.json.genre unset so profile beats style dynamically.
  const writeGenre =
    genre !== undefined
      ? { genre }
      : profile?.json?.genre !== undefined
        ? {}
        : style.json.genre && style.json.genre !== 'explainer'
          ? { genre: style.json.genre }
          : {};
  Object.assign(json, {
    name: nameFrom(folder),
    title: folder,
    language,
    style: style.slug,
    ...writeGenre,
    profile: profile?.name ?? null,
    preset,
    seed: randomInt(2 ** 32),
    voice: voiceFor(profile, language),
    budget: { ...DEFAULTS.budget },
  });

  try {
    await mkdir(root, { recursive: true });
    await cp(templates, root, { recursive: true, filter: (source) => !MADE.has(relative(templates, source)) });
    // a style's own starter (its film.js, cover.js, shots) goes over the shared templates
    const own = join(style.dir, 'template');
    if (existsSync(own)) await cp(own, root, { recursive: true });
    await chmod(join(root, 'build.sh'), 0o755);
    await writeFile(join(root, 'script.json'), jsonText({ ...script, language }));
    await writeFile(join(root, 'film.json'), jsonText(json)); // last: a folder without film.json is not a film
    return loadFilm(root, { libDir }); // what was made is read back, so a film that cannot be loaded is not left
  } catch (err) {
    await undo(root, existed);
    throw err;
  }
}

// ---------------------------------------------------------------- loading a film

// What a film.json must say, and what it must not say wrongly. The keys it may leave out are the ones that
// have an answer without it. No message repeats a value.
function checkFilmJson(json, file) {
  const bad = (problem) => new Error(`${file}: ${problem}`);
  if (typeof json.name !== 'string' || !FILM_NAME.test(json.name)) {
    throw bad('name must be a lower-case name of letters, digits and hyphens');
  }
  if (typeof json.title !== 'string') throw bad('title must be a string');
  if (typeof json.language !== 'string' || !LANGUAGE.test(json.language)) {
    throw bad('language must be a language code such as en or zh-CN');
  }
  if (typeof json.style !== 'string' || json.style === '') throw bad('style must be the name of a style');
  if (json.genre !== undefined && !GENRES.includes(json.genre)) throw bad(`genre must be one of ${GENRES.join(', ')}`);
  if (json.profile != null && (typeof json.profile !== 'string' || json.profile === '')) {
    throw bad('profile must be the name of a profile, or null');
  }
  if (!PRESETS.includes(json.preset)) throw bad(`preset must be one of ${PRESETS.join(', ')}`);
  if (typeof json.fps !== 'number' || !Number.isFinite(json.fps) || json.fps <= 0) {
    throw bad('fps must be a number above 0');
  }
  if (!Number.isInteger(json.seed) || json.seed < 0 || json.seed >= 2 ** 32) {
    throw bad('seed must be a whole number from 0 to 4294967295');
  }
  if (json.raster != null && json.raster !== 'gpu' && json.raster !== 'software') {
    throw bad("raster must be null, 'gpu' or 'software'");
  }
  if (json.voice != null && !isObject(json.voice)) throw bad('voice must be an object, or null');
  if (json.voices !== undefined) {
    if (!isObject(json.voices)) throw bad('voices must be an object mapping speaker names to voice objects');
    for (const [speaker, spec] of Object.entries(json.voices)) {
      if (!isObject(spec) || typeof spec.provider !== 'string' || spec.provider === '') {
        throw bad(`voices.${speaker} must be an object with a "provider" string`);
      }
    }
  }
  if (json.factual !== undefined && typeof json.factual !== 'boolean') throw bad('factual must be a boolean');
  for (const key of ['images', 'budget', 'checks']) {
    if (json[key] !== undefined && !isObject(json[key])) throw bad(`${key} must be an object`);
  }
  // The budget is what stops a batch that costs too much, so a wrong one must not pass as a number.
  for (const key of ['images', 'voice']) {
    const amount = json.budget?.[key];
    if (amount !== undefined && !(typeof amount === 'number' && Number.isFinite(amount) && amount >= 0)) {
      throw bad(`budget.${key} must be a number, 0 or more`);
    }
  }
  if (json.budget?.currency !== undefined && typeof json.budget.currency !== 'string') {
    throw bad('budget.currency must be a string');
  }
}

/**
 * Read a film folder: film.json (checked), its style and its profile, and the settings that follow from them.
 * script.json and timeline.json are read as they are when they are there; later steps check them.
 * @param {string} dir
 * @param {{ libDir?: string }} [options] `libDir`, the library to find the style in, is the running one
 * @returns {Film}
 */
export function loadFilm(dir, { libDir = libRoot() } = {}) {
  const root = resolve(dir);
  const file = join(root, 'film.json');
  if (!existsSync(file)) throw new Error(`${root} is not a film folder: it has no film.json`);
  const json = readJsonObject(file);
  checkFilmJson(json, file);

  const style = loadStyle(json.style, libDir);
  const profile = json.profile == null ? null : loadProfile(json.profile);
  // a film no layer gives a genre is an explainer, and takes the explainer's pauses (a 2 s hold at the end) and
  // hook warning like any other genre's film
  const effectiveGenre = json.genre ?? profile?.json?.genre ?? style.json.genre ?? 'explainer';
  let baseDefaults = json.preset === '9:16'
    ? resolveSettings({ defaults: DEFAULTS, style: { subtitles: { burnIn: true } } })
    : DEFAULTS;
  baseDefaults = resolveSettings({ defaults: baseDefaults, style: genreLayer(effectiveGenre) });
  const layers = { defaults: baseDefaults, style: style.json, profile: profile?.json, film: json, instruction: {} };
  const settings = resolveSettings(layers);

  const film = { dir: root, json, settings, style, profile };
  for (const part of ['script', 'timeline']) {
    const partFile = join(root, `${part}.json`);
    if (existsSync(partFile)) film[part] = readJsonObject(partFile);
  }
  return film;
}
