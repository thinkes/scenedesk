// What a film page learns from the server at /@settings: its format and size, safe area, frame rate, seed,
// language, fonts, the profile's cards, and the subtitle cues. The page cannot read the profile or the user's
// settings itself, so the server resolves them (lib/film.mjs) and hands over only what the page draws with.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { libRoot } from '../../lib/home.mjs';
import { loadFilm } from '../../lib/film.mjs';

const read = (file) => JSON.parse(readFileSync(file, 'utf8'));

/** The engine's format presets (engine/presets.json). */
export function presets(libDir = libRoot()) {
  return read(join(libDir, 'engine', 'presets.json'));
}

/** The font map (engine/fonts.json): family → { file, licence, scripts }. */
export function fontMap(libDir = libRoot()) {
  return read(join(libDir, 'engine', 'fonts.json'));
}

/** A family's file name for a per-film subset: "LXGW WenKai" → "lxgw-wenkai.ttf". */
export const subsetName = (family) => `${family.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}.ttf`;

/** The language's base (zh-CN → zh). */
export const baseLanguage = (code) => String(code ?? 'en').split('-')[0].toLowerCase();

/**
 * The font families a film uses, by role: the style's fonts for its language, then the profile's.
 * @returns {Record<string, string>} role → family
 */
export function filmFonts(film) {
  const lang = baseLanguage(film.json.language);
  const fromStyle = film.style.json.fonts ?? {};
  const fromProfile = film.profile?.json.fonts ?? {};
  const pick = (table) => table?.[film.json.language] ?? table?.[lang] ?? {};
  const roles = { ...(fromStyle.default ?? {}), ...pick(fromStyle), ...pick(fromProfile) };
  if (Object.keys(roles).length === 0) roles.label = lang === 'zh' || lang === 'ja' ? 'LXGW WenKai' : 'EB Garamond';
  roles.title ??= roles.label;
  roles.label ??= roles.title;
  roles.subtitle ??= roles.label;
  return roles;
}

/**
 * The settings a film page needs.
 * @param {string} filmDir
 * @param {{ libDir?: string, preset?: string }} [options] preset: another of the film's formats (a cover for 9:16
 *   of a 16:9 film); its size and safe area replace the film's own
 */
export async function pageSettings(filmDir, { libDir = libRoot(), preset: asked } = {}) {
  const film = loadFilm(filmDir, { libDir });
  const all = presets(libDir);
  const name = asked && asked !== film.json.preset ? asked : film.json.preset;
  if (!all[name] || !all[name].size) throw new Error(`there is no format '${name}'; there are ${Object.keys(all).filter((k) => all[k].size).join(', ')}`);
  const preset = all[name];
  const own = name === film.json.preset;
  const safe = { ...preset.safe, ...(film.settings.safeAreas?.[name] ?? {}) };
  const map = fontMap(libDir);

  const roles = filmFonts(film);
  const fonts = [...new Set(Object.values(roles))].map((family) => {
    const subset = join(filmDir, 'fonts', subsetName(family));
    if (existsSync(subset)) return { family, url: `/fonts/${subsetName(family)}` };
    const entry = map[family];
    if (!entry) throw new Error(`unknown font family '${family}'; known: ${Object.keys(map).join(', ')}`);
    return { family, url: `/@scenedesk/fonts/${encodeURIComponent(entry.file)}` };
  });

  const cards = {};
  for (const slot of ['title', 'end']) {
    const path = film.settings.cards?.[slot];
    if (film.profile && typeof path === 'string' && path.startsWith('cards/')) cards[slot] = `/@profile/${path}`;
  }

  let cues = [];
  if (film.timeline) {
    const { buildCues } = await import('../subtitles/cues.mjs');
    cues = buildCues(film.timeline, {
      lang: film.json.language,
      preset: film.json.preset,
      fps: film.json.fps,
      overrides: film.settings.subtitles,
      presets: all,
    });
  }

  return {
    film: film.json,
    preset: name,
    // film.json may give its own pixel size (tests, unusual formats); otherwise the preset's
    size: own && Array.isArray(film.json.size) ? { w: film.json.size[0], h: film.json.size[1] } : { w: preset.size[0], h: preset.size[1] },
    safe,
    fps: film.json.fps,
    seed: film.json.seed,
    language: film.json.language,
    fonts,
    fontRoles: roles,
    cards,
    subtitles: { burnIn: Boolean(film.settings.subtitles?.burnIn), cues },
    labels: film.settings.labels ?? {},
    hasArt: existsSync(join(filmDir, 'art', 'manifest.json')),
    hasMedia: existsSync(join(filmDir, 'media', 'manifest.json')),
    // the sound the preview plays: the master, else the animatic mix, else the voice alone
    audio: ['mix/master.wav', 'mix/preview.wav', 'mix/voice.wav'].find((f) => existsSync(join(filmDir, f))) ?? null,
    settings: {
      subtitles: film.settings.subtitles ?? {},
      labels: film.settings.labels ?? {},
      mode: film.settings.mode ?? 'express',
    },
  };
}

/**
 * Start the server for a film, with its settings route and its profile's cards.
 * @param {string} filmDir
 * @param {{ libDir?: string, onNote?: Function }} [options]
 */
export async function filmServer(filmDir, { libDir = libRoot(), onNote } = {}) {
  const { startServer } = await import('./server.mjs');
  const film = loadFilm(filmDir, { libDir });
  return startServer({
    filmDir: film.dir,
    libDir,
    profileDir: film.profile?.dir,
    onNote,
    settings: (query) => pageSettings(film.dir, { libDir, preset: query?.get('preset') ?? undefined }),
  });
}
