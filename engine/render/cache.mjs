// Incremental segment render cache: hashes every global and per-segment input (the engine runtime, every style
// engine, the techniques and library items the page can load, renderer, browser flags, encoder, settings, film.js,
// timeline, the film's assets, and the contributing shot modules including transition overlaps) so unchanged shot
// segments are reused without re-rendering frames, and a scenedesk update or an edited preset re-renders them.
import { createHash } from 'node:crypto';
import { constants, existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { copyFile, mkdir, readdir, rename, rm, stat } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { home, libRoot } from '../../lib/home.mjs';
import { browserArgs } from './browser.mjs';
import { encoderArgs } from './encode.mjs';

// The library kinds a film page loads through /@lib/ (sounds and music go to the mix, not the picture).
const VISUAL_KINDS = ['transition', 'camera', 'light', 'atmosphere', 'recipe'];

const MAX_STALE_SEGMENTS = 32;

const sha256 = (data) => createHash('sha256').update(data).digest('hex');

function hashFileContent(file) {
  if (!file || !existsSync(file)) return null;
  try {
    if (!statSync(file).isFile()) return null;
    return sha256(readFileSync(file));
  } catch {
    return null;
  }
}

function walkFiles(dir, out = []) {
  if (!dir || !existsSync(dir)) return out;
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  } catch {
    return out;
  }
  for (const e of entries) {
    if (e.name.startsWith('.')) continue;
    const full = join(dir, e.name);
    if (e.isDirectory()) walkFiles(full, out);
    else if (e.isFile()) out.push(full);
  }
  return out;
}

function hashTreeContents(dir) {
  const h = createHash('sha256');
  for (const f of walkFiles(dir)) {
    h.update(relative(dir, f).replace(/\\/g, '/'));
    h.update('\0');
    h.update(readFileSync(f));
    h.update('\0');
  }
  return h.digest('hex');
}

function hashTreeStats(dir) {
  const h = createHash('sha256');
  for (const f of walkFiles(dir)) {
    const st = statSync(f);
    h.update(`${relative(dir, f).replace(/\\/g, '/')}:${st.size}:${Math.trunc(st.mtimeMs)}\n`);
  }
  return h.digest('hex');
}

function resolveShotFile(film, modPath) {
  if (!modPath || typeof modPath !== 'string') return null;
  if (modPath.startsWith('/@profile/') && film.profile?.dir) {
    return resolve(film.profile.dir, modPath.slice('/@profile/'.length));
  }
  if (modPath.startsWith('/@')) return null;
  const rel = modPath.replace(/^\.?\//, '');
  return resolve(film.dir, rel);
}

function subfolders(dir) {
  try {
    return readdirSync(dir, { withFileTypes: true })
      .filter((e) => e.isDirectory() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
  } catch {
    return [];
  }
}

/**
 * One hash of everything a film page can load from the library rather than from the film: the engine runtime and
 * its presets and font map, every style's engine and style.json (styles import each other's parts), the
 * techniques, the transitions, camera moves, lights, atmospheres and recipes of the repository's and the user's
 * library, and the downloaded fonts (by size and time: they are large). A scenedesk update, or an edited preset,
 * changes it, so no segment drawn by older code is reused.
 * @param {{ libDir?: string, userLibraryDir?: string }} [roots]
 * @returns {string}
 */
export function runtimeFingerprint({ libDir = libRoot(), userLibraryDir = join(home().root, 'library') } = {}) {
  const h = createHash('sha256');
  const part = (label, value) => h.update(`\0${label}:${value}`);
  part('engine/runtime', hashTreeContents(join(libDir, 'engine', 'runtime')));
  for (const file of ['presets.json', 'fonts.json']) part(`engine/${file}`, hashFileContent(join(libDir, 'engine', file)) ?? '');
  part('techniques', hashTreeContents(join(libDir, 'techniques')));
  for (const slug of subfolders(join(libDir, 'styles'))) {
    part(`styles/${slug}/style.json`, hashFileContent(join(libDir, 'styles', slug, 'style.json')) ?? '');
    part(`styles/${slug}/engine`, hashTreeContents(join(libDir, 'styles', slug, 'engine')));
  }
  for (const [name, root] of [['library', join(libDir, 'library')], ['user-library', userLibraryDir]]) {
    for (const kind of VISUAL_KINDS) part(`${name}/${kind}`, hashTreeContents(join(root, kind)));
  }
  part('fonts', hashTreeStats(join(libDir, 'fonts')));
  return h.digest('hex');
}

/** Where cached encoded segments live for a film (under gitignored out/). */
export const segmentCacheDir = (filmDir) => join(filmDir, 'out', '.segments');

/**
 * Compute deterministic 24-hex-character cache keys for each planned segment.
 * `libDir` and `userLibraryDir` are the library the page is served from (see runtimeFingerprint); tests point
 * them elsewhere.
 */
export function computeSegmentKeys({
  film,
  settings,
  mode,
  reference,
  browserVersion,
  encoder = {},
  engineVersion,
  segments,
  shots,
  fps,
  libDir = libRoot(),
  userLibraryDir = join(home().root, 'library'),
}) {
  const shotFiles = new Map();
  const knownShotFileSet = new Set();
  for (const s of shots) {
    const f = resolveShotFile(film, s.module);
    if (f) {
      shotFiles.set(s.id, f);
      knownShotFileSet.add(f);
    }
  }

  // Strip film.raster from settings/film.json because the resolved `mode` is hashed explicitly above:
  // otherwise locking film.json.raster at the end of the first full render would miss the cache on render #2.
  const normSettings = settings?.film
    ? { ...settings, film: { ...settings.film, raster: undefined } }
    : settings;
  const base = createHash('sha256');
  base.update(JSON.stringify({
    engineVersion,
    mode,
    reference,
    browserVersion,
    browserArgs: browserArgs(mode),
    encoder: encoderArgs({ fps, out: '-', crf: encoder.crf ?? 14, preset: encoder.preset ?? 'medium' }),
    settings: normSettings,
  }));
  base.update(`\0runtime:${runtimeFingerprint({ libDir, userLibraryDir })}`);
  const filmJsonNorm = { ...(film.json ?? {}), raster: undefined };
  base.update(`\0film.json:${JSON.stringify(filmJsonNorm)}`);
  for (const rel of ['film.js', 'index.html', 'timeline.json', 'art/manifest.json', 'media/manifest.json']) {
    base.update(`\0${rel}:${hashFileContent(join(film.dir, rel)) ?? ''}`);
  }
  // Root-level helper JS/MJS modules outside film.js/cover.js
  for (const entry of readdirSync(film.dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (!entry.isFile()) continue;
    if (!/\.(?:m?js|json)$/i.test(entry.name)) continue;
    if (['film.json', 'film.js', 'cover.js', 'timeline.json', 'script.json'].includes(entry.name)) continue;
    base.update(`\0root:${entry.name}:${hashFileContent(join(film.dir, entry.name)) ?? ''}`);
  }
  // Shared helper files inside shots/ that are not individual shot modules
  for (const f of walkFiles(join(film.dir, 'shots'))) {
    if (knownShotFileSet.has(f)) continue;
    base.update(`\0shared:${relative(film.dir, f).replace(/\\/g, '/')}:${hashFileContent(f) ?? ''}`);
  }
  // Style metadata + style engine implementation
  base.update(`\0style-json:${hashFileContent(join(film.style.dir, 'style.json')) ?? ''}`);
  base.update(`\0style-engine:${hashTreeContents(join(film.style.dir, 'engine'))}`);
  // Film-local library items & profile cards
  base.update(`\0film-lib:${hashTreeContents(join(film.dir, 'library'))}`);
  if (film.profile?.dir) base.update(`\0profile-cards:${hashTreeContents(join(film.profile.dir, 'cards'))}`);
  // Binary asset metadata (art, extracted media frames, subset fonts)
  base.update(`\0art:${hashTreeStats(join(film.dir, 'art'))}`);
  base.update(`\0media:${hashTreeStats(join(film.dir, 'media', 'frames'))}`);
  base.update(`\0fonts:${hashTreeStats(join(film.dir, 'fonts'))}`);
  const baseHash = base.digest('hex');

  // Content hash of each individual shot module.
  const shotHashes = new Map();
  for (const s of shots) {
    const f = shotFiles.get(s.id);
    shotHashes.set(s.id, f ? hashFileContent(f) ?? 'missing' : 'inline');
  }

  // Per-segment key combining global base + frame bounds + every shot whose draw or transition overlaps [t0, t1).
  return segments.map((seg) => {
    const t0 = seg.from / fps;
    const t1 = seg.to / fps;
    const h = createHash('sha256');
    h.update(`${baseHash}\0${fps}\0${seg.from}:${seg.to}`);
    for (let i = 0; i < shots.length; i++) {
      const s = shots[i];
      const next = shots[i + 1];
      const outEnd = next?.transition?.dur ? Math.max(s.end, next.start + next.transition.dur) : s.end;
      if (t1 > s.start + 1e-6 && t0 < outEnd - 1e-6) {
        h.update(`\0shot:${s.id}:${s.start}:${s.end}:${s.module ?? ''}:${JSON.stringify(s.transition ?? null)}:${shotHashes.get(s.id)}`);
      }
    }
    return h.digest('hex').slice(0, 24);
  });
}

/** Save an encoded segment file atomically into the segment cache. */
export async function storeCachedSegment(cacheDir, key, sourceFile) {
  await mkdir(cacheDir, { recursive: true });
  const target = join(cacheDir, `${key}.mp4`);
  const tmp = join(cacheDir, `.${key}.${process.pid}.tmp`);
  await copyFile(sourceFile, tmp, constants.COPYFILE_FICLONE); // a clone where the file system can (APFS, Btrfs)
  await rename(tmp, target);
  return target;
}

/** Remove oldest unused cached segments beyond MAX_STALE_SEGMENTS so out/.segments/ stays compact. */
export async function pruneSegmentCache(cacheDir, keepKeys) {
  if (!existsSync(cacheDir)) return;
  const keep = new Set([...keepKeys].map((k) => `${k}.mp4`));
  const entries = (await readdir(cacheDir)).filter((name) => name.endsWith('.mp4') && !keep.has(name));
  if (entries.length <= MAX_STALE_SEGMENTS) return;
  const withTime = await Promise.all(
    entries.map(async (name) => ({ name, mtimeMs: (await stat(join(cacheDir, name))).mtimeMs })),
  );
  withTime.sort((a, b) => b.mtimeMs - a.mtimeMs);
  for (const stale of withTime.slice(MAX_STALE_SEGMENTS)) {
    await rm(join(cacheDir, stale.name), { force: true });
  }
}
