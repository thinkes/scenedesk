// The library (§6.15): presets and recipes that films reuse, and the sounds of the installed packs.
//
// An item is a folder <root>/<kind>/<id>/ with item.json and, for code, index.js exporting apply(params, ctx):
//   { id, kind, title, purpose, avoid, styles, genres?, moods, means?, params, uses?, bed?, tags?, licence, author }
//   genres: the genres it is made for (explainer, commercial, cinema, documentary), or ['any'] (the default)
//   params: { <name>: { type: 'number' | 'string' | 'boolean' | 'enum' | 'json', default, min?, max?, options?, help? } }
// Roots, first match wins: the film's library/, the user's (<user data>/library), the repository's (library/).
// Agents read the compact index (library/index.json and `scenedesk library search`), not the item folders.
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';
import { SYNTH_PACK } from '../audio/pack-v1.mjs';
import { AUDIO_FILE_RE, inferAudioLayer } from '../audio/sounds.mjs';
import { presetContext, withDefaults } from '../engine/runtime/library.js';
import { home, libRoot, userAudioDir } from './home.mjs';
import { GENRES } from './settings.mjs';
import { readZip, writeZip } from './zip.mjs';

export const KINDS = ['transition', 'camera', 'light', 'atmosphere', 'recipe'];
const ID = /^[a-z0-9][a-z0-9-]*(~[a-z0-9-]+)?$/;
const PARAM_TYPES = ['number', 'string', 'boolean', 'enum', 'json'];
const CODE_LICENCES = ['MIT'];
const SOUND_LICENCES = ['CC0-1.0', 'public-domain', 'CC-BY-4.0', 'own-cc0'];
/** The genres an item may name; 'any' stands alone. */
const ITEM_GENRES = [...GENRES, 'any'];
/** The genres an item is made for: what it says, or any. */
export const genresOf = (item) => (Array.isArray(item?.genres) && item.genres.length ? item.genres : ['any']);

/** The library roots for a film (or none), first match first. */
export function libraryRoots(filmDir) {
  const roots = [];
  if (filmDir) roots.push({ name: 'film', dir: join(filmDir, 'library') });
  roots.push({ name: 'user', dir: join(home().root, 'library') });
  roots.push({ name: 'repo', dir: join(libRoot(), 'library') });
  return roots;
}

/** Every item in one root: [{ item, dir, root }]. */
export function readItems(root) {
  const out = [];
  for (const kind of KINDS) {
    const kindDir = join(root.dir, kind);
    if (!existsSync(kindDir)) continue;
    for (const id of readdirSync(kindDir).sort()) {
      const file = join(kindDir, id, 'item.json');
      if (!existsSync(file)) continue;
      let item;
      try {
        item = JSON.parse(readFileSync(file, 'utf8'));
      } catch (err) {
        throw new Error(`${file} is not valid JSON: ${err.message}`);
      }
      out.push({ item, dir: join(kindDir, id), root: root.name, folder: id });
    }
  }
  return out;
}

const styleExists = (name) => existsSync(join(libRoot(), 'styles', name, 'style.json')) || existsSync(join(home().styles, name, 'style.json'));
const styleJson = (name) => {
  for (const dir of [join(libRoot(), 'styles', name), join(home().styles, name)]) {
    if (existsSync(join(dir, 'style.json'))) return JSON.parse(readFileSync(join(dir, 'style.json'), 'utf8'));
  }
  return null;
};

/**
 * The problems with one item (an empty list when it is good).
 * @param {{ item: object, folder?: string }} entry
 * @param {{ ids?: Set<string> }} [o] every id in reach, for a recipe's `uses`
 */
export function validateItem({ item, folder }, { ids } = {}) {
  const problems = [];
  const where = item?.id ?? folder ?? '(an item)';
  const need = (cond, text) => {
    if (!cond) problems.push(`${where}: ${text}`);
  };
  need(item && typeof item === 'object', 'item.json must hold an object');
  if (!item || typeof item !== 'object') return problems;
  need(typeof item.id === 'string' && ID.test(item.id), 'id must be lower-case letters, digits and hyphens');
  need(folder === undefined || folder === item.id, `the folder is called '${folder}', but the id is '${item.id}'`);
  need(KINDS.includes(item.kind), `kind must be one of ${KINDS.join(', ')}`);
  for (const k of ['title', 'purpose', 'avoid']) need(typeof item[k] === 'string' && item[k].trim().length > 0, `${k} must say something`);
  need(Array.isArray(item.styles) && item.styles.length > 0, 'styles must list the styles it works in');
  for (const s of item.styles ?? []) need(styleExists(s), `there is no style called '${s}'`);
  if (item.genres !== undefined) {
    need(Array.isArray(item.genres) && item.genres.length > 0, `genres must list the genres it is made for (${GENRES.join(', ')}), or any`);
    for (const g of Array.isArray(item.genres) ? item.genres : []) need(ITEM_GENRES.includes(g), `there is no genre called '${g}'; use ${ITEM_GENRES.join(', ')}`);
    need(!Array.isArray(item.genres) || !item.genres.includes('any') || item.genres.length === 1, "genres: 'any' stands alone");
  }
  need(Array.isArray(item.moods), 'moods must be a list (it may be empty)');
  need(CODE_LICENCES.includes(item.licence), `licence must be ${CODE_LICENCES.join(' or ')} for code`);
  need(typeof item.author === 'string' && item.author.length > 0, 'author is missing');
  need(item.params && typeof item.params === 'object' && !Array.isArray(item.params), 'params must be an object (it may be empty)');
  for (const [name, spec] of Object.entries(item.params ?? {})) {
    need(PARAM_TYPES.includes(spec?.type), `parameter ${name}: type must be one of ${PARAM_TYPES.join(', ')}`);
    need(spec && 'default' in spec, `parameter ${name} has no default`);
    if (spec?.type === 'number') {
      need(typeof spec.default === 'number', `parameter ${name}: the default is not a number`);
      need(spec.min === undefined || spec.default >= spec.min, `parameter ${name}: the default ${spec.default} is below its min ${spec.min}`);
      need(spec.max === undefined || spec.default <= spec.max, `parameter ${name}: the default ${spec.default} is above its max ${spec.max}`);
    }
    if (spec?.type === 'enum') need(Array.isArray(spec.options) && spec.options.includes(spec.default), `parameter ${name}: the default is not one of its options`);
  }
  if (item.kind === 'transition') {
    need(Array.isArray(item.means) && item.means.length > 0, 'a transition says what it means (means)');
    for (const s of item.styles ?? []) {
      const style = styleJson(s);
      if (!style) continue;
      const engineKind = item.engine ?? item.id;
      if (engineKind === 'cut') continue;
      const allowed = style.transitions?.[engineKind]?.means;
      need(Array.isArray(allowed), `style ${s} has no transition '${engineKind}'`);
      for (const m of item.means ?? []) need(!allowed || allowed.includes(m), `style ${s} does not let ${engineKind} mean '${m}' (it may mean ${allowed?.join(', ')})`);
    }
  }
  if (item.kind === 'atmosphere') need(typeof item.bed === 'string' && /^(synth|pack|user):/.test(item.bed), 'an atmosphere names its bed (synth:, pack: or user:)');
  if (item.kind === 'recipe') {
    need(Array.isArray(item.uses), 'a recipe lists the items it uses');
    for (const u of item.uses ?? []) need(!ids || ids.has(u), `uses '${u}', which is not in the library`);
  }
  return problems;
}

/** Load an item's code and apply it with its defaults (or `params`) in a context. */
export async function applyEntry(entry, params = {}, ctx = presetContext({ from: 'l01', to: 'l02', dur: 6 })) {
  const file = join(entry.dir, 'index.js');
  if (!existsSync(file)) throw new Error(`${entry.item.id} has no index.js`);
  const mod = await import(`${pathToFileURL(file).href}?v=${statSync(file).mtimeMs}`);
  if (typeof mod.apply !== 'function') throw new Error(`${entry.item.id}: index.js must export apply(params, ctx)`);
  return mod.apply(withDefaults(entry.item, params), ctx);
}

/** Every entry in the roots, with what each shadows. */
export function allEntries(roots) {
  const seen = new Map();
  const out = [];
  for (const root of roots) {
    for (const e of readItems(root)) {
      const key = `${e.item.kind}/${e.item.id}`;
      if (seen.has(key)) {
        seen.get(key).shadows.push(`${e.root}:${relative(libRoot(), e.dir) || e.dir}`);
        continue;
      }
      const entry = { ...e, shadows: [] };
      seen.set(key, entry);
      out.push(entry);
    }
  }
  return out;
}

/**
 * The first item called `id` (of `kind`, if given), and what it shadows.
 * @returns {{ item: object, dir: string, root: string, shadows: string[] }}
 */
export function resolveItem(id, roots, kind) {
  const matches = [];
  for (const root of roots) for (const e of readItems(root)) if (e.item.id === id && (!kind || e.item.kind === kind)) matches.push(e);
  if (matches.length === 0) throw new Error(`there is no ${kind ?? 'library item'} called '${id}'; try \`scenedesk library search\``);
  return { ...matches[0], shadows: matches.slice(1).map((m) => `${m.root}:${m.dir}`) };
}

// ------------------------------------------------------------------------------------------------- sounds

/**
 * The sound packs in reach: [{ pack, dir, manifest }]. `user: false` leaves out the packs in the user's folder,
 * for the repository's own index.
 */
export function soundPacks({ user = true } = {}) {
  const out = [];
  for (const root of [...(user ? [join(home().root, 'sounds-packs')] : []), join(libRoot(), 'library', 'sounds')]) {
    let names;
    try {
      names = readdirSync(root).sort();
    } catch (err) {
      // a folder that is not there, or that this process may not read, holds no packs
      if (['ENOENT', 'ENOTDIR', 'EPERM', 'EACCES'].includes(err.code)) continue;
      throw err;
    }
    for (const pack of names) {
      const file = join(root, pack, 'manifest.json');
      if (!existsSync(file)) continue;
      const manifest = JSON.parse(readFileSync(file, 'utf8'));
      if (out.some((p) => p.pack === pack)) continue;
      out.push({ pack, dir: join(root, pack), manifest });
    }
  }
  // pack v1's sounds made in code are always there: rendered on the spot when the pack is not built
  if (!out.some((p) => p.pack === 'scenedesk-v1')) {
    const sounds = SYNTH_PACK.map(({ id, category, layer, tags, styles, moods, licence }) => ({ id, category, layer, tags, styles: styles ?? ['any'], moods: moods ?? [], licence }));
    out.push({ pack: 'scenedesk-v1', dir: null, manifest: { name: 'scenedesk-v1', sounds } });
  }
  return out;
}

// ------------------------------------------------------------------------------------------------- index

const CJK = /[\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff]/u;
const VALID_LAYERS = new Set(['bed', 'foley', 'transition', 'accent', 'sting', 'comic']);
const words = (text) => String(text ?? '').toLowerCase().normalize('NFKC').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const norm = (text) => String(text ?? '').toLowerCase().normalize('NFKC');
const tokenMatches = (x, w) => (CJK.test(w) ? x.includes(w) : x.startsWith(w));

const extAudioCache = new Map();

/**
 * Rows for an external local audio folder (`userAudioDir()`): reads `INDEX.json` when present, or walks the
 * folder's audio files. Cached by folder and mtime; never touches `library/index.json`.
 * @param {string | null} [dir]
 */
export function externalAudioRows(dir = userAudioDir()) {
  if (!dir) return [];
  const indexFile = join(dir, 'INDEX.json');
  let stamp;
  let hasIndex = false;
  try {
    if (existsSync(indexFile)) {
      stamp = `idx:${statSync(indexFile).mtimeMs}`;
      hasIndex = true;
    } else {
      stamp = `dir:${statSync(dir).mtimeMs}`;
    }
  } catch (err) {
    if (['ENOENT', 'ENOTDIR', 'EPERM', 'EACCES'].includes(err.code)) return [];
    throw err;
  }
  const cacheKey = `${dir}\0${stamp}`;
  if (extAudioCache.has(cacheKey)) return extAudioCache.get(cacheKey);

  let rawEntries = [];
  if (hasIndex) {
    const parsed = JSON.parse(readFileSync(indexFile, 'utf8'));
    rawEntries = Array.isArray(parsed) ? parsed : parsed?.files ?? [];
  } else {
    try {
      rawEntries = readdirSync(dir, { recursive: true })
        .map((f) => String(f).replace(/\\/g, '/'))
        .filter((rel) => !rel.split('/').some((seg) => seg.startsWith('.')) && AUDIO_FILE_RE.test(rel))
        .sort()
        .map((path) => {
          const parts = path.split('/');
          return { path, category: parts.length > 1 ? parts[0] : '', subcategory: parts.length > 2 ? parts[1] : '', group: parts.length > 3 ? parts.slice(2, -1).join('/') : '', tags: parts.slice(0, -1) };
        });
    } catch (err) {
      if (['ENOENT', 'ENOTDIR', 'EPERM', 'EACCES'].includes(err.code)) return [];
      throw err;
    }
  }

  const rows = [];
  for (const entry of rawEntries) {
    const rel = String(entry?.path ?? '').replace(/\\/g, '/').replace(/^\/+/, '');
    if (!rel || rel.split('/').some((seg) => seg === '..' || seg.startsWith('.'))) continue;
    const isMusic = entry.category === 'music' || rel.startsWith('music/');
    const kind = isMusic ? 'music' : 'sound';
    const hint = [entry.category, entry.subcategory, entry.group, rel].filter(Boolean).join('/');
    const layer = isMusic ? 'music' : VALID_LAYERS.has(entry.layer) ? entry.layer : inferAudioLayer(hint);
    const title = entry.title ?? basename(rel, extname(rel));
    const where = [entry.subcategory, entry.group].filter(Boolean).join(' / ') || entry.category || (dirname(rel) !== '.' ? dirname(rel) : '');
    const purpose = isMusic ? `${where || 'local music'} (music)` : `${where || 'local audio'} (${layer})`;
    const tags = [...new Set([...(entry.tags ?? []), ...(entry.group ? [entry.group] : []), ...(entry.subcategory ? [entry.subcategory] : [])])];
    const aliases = Array.isArray(entry.dedup_aliases) ? entry.dedup_aliases.join(' ') : '';
    const _hay = norm(`${rel} ${title} ${purpose} ${tags.join(' ')} ${aliases}`);
    rows.push({
      id: rel, kind, title, purpose, styles: ['any'], genres: ['any'], moods: entry.moods ?? [], means: [], tags,
      root: 'audio-dir', layer, licence: entry.licence ?? 'local', _hay,
    });
  }
  extAudioCache.set(cacheKey, rows);
  return rows;
}

/**
 * One compact row per item and per sound. The repository's index (`npm run gen:index`) passes only the
 * repository root and `userPacks: false`, so nothing from the user's folders is listed in it.
 */
export function buildIndex(roots, { userPacks = true, externalAudio = false } = {}) {
  const rows = allEntries(roots).map(({ item, root }) => ({
    id: item.id, kind: item.kind, title: item.title, purpose: item.purpose, styles: item.styles, genres: genresOf(item), moods: item.moods ?? [],
    means: item.means ?? [], tags: item.tags ?? [], root,
  }));
  for (const { pack, manifest } of soundPacks({ user: userPacks })) {
    for (const s of manifest.sounds ?? []) {
      rows.push({ id: s.id, kind: 'sound', title: s.title ?? s.id, purpose: s.purpose ?? `${s.category} (${s.layer})`, styles: s.styles ?? [], genres: ['any'], moods: s.moods ?? [], means: [], tags: s.tags ?? [], root: `pack:${pack}`, layer: s.layer, licence: s.licence });
    }
  }
  // the user's own sounds (promoted or installed), named user:<id>; only when the user's library is searched,
  // so the repository's index never lists them
  const user = roots.find((r) => r.name === 'user');
  const soundDir = user && join(user.dir, 'sound');
  if (soundDir) {
    let ids = [];
    try {
      ids = readdirSync(soundDir).sort();
    } catch (err) {
      if (!['ENOENT', 'ENOTDIR', 'EPERM', 'EACCES'].includes(err.code)) throw err;
    }
    for (const id of ids) {
      const file = join(soundDir, id, 'item.json');
      if (!existsSync(file)) continue;
      const s = JSON.parse(readFileSync(file, 'utf8'));
      rows.push({ id, kind: 'sound', title: s.title ?? id, purpose: s.purpose ?? `your sound (${s.layer ?? 'foley'})`, styles: s.styles ?? ['any'], genres: ['any'], moods: s.moods ?? [], means: [], tags: s.tags ?? [], root: 'user', layer: s.layer, licence: s.licence });
    }
  }
  if (externalAudio && user) {
    rows.push(...externalAudioRows());
  }
  return rows.sort((a, b) => a.kind.localeCompare(b.kind) || a.id.localeCompare(b.id));
}

/**
 * Rank rows by the words, in the title (3), the id (2), the tags (2) and the purpose (1), an exact name first; filter by kind, style,
 * genre, mood and meaning. With a genre, an item made for it comes before one made for any genre.
 */
export function search(index, query, { kind, style, genre, mood, means } = {}) {
  const q = words(query);
  const scored = [];
  const whole = q.join(' ');
  for (const row of index) {
    if (kind && row.kind !== kind) continue;
    if (style && !row.styles.includes(style) && !row.styles.includes('any')) continue;
    const genres = row.genres ?? ['any'];
    if (genre && !genres.includes(genre) && !genres.includes('any')) continue;
    if (mood && !row.moods.includes(mood)) continue;
    if (means && !row.means.includes(means)) continue;
    if (q.length > 0 && row._hay !== undefined && !q.some((w) => row._hay.includes(w))) continue;
    const t = words(row.title);
    const id = words(row.id.replace(/[-/_.]+/g, ' '));
    const tags = row.tags.flatMap(words);
    const purpose = words(row.purpose);
    // the item a person names exactly comes first
    let score = whole && (whole === id.join(' ') || whole === t.join(' ')) ? 10 : 0;
    for (const w of q) {
      score += 3 * t.filter((x) => tokenMatches(x, w)).length + 2 * id.filter((x) => tokenMatches(x, w)).length + 2 * tags.filter((x) => tokenMatches(x, w)).length + purpose.filter((x) => tokenMatches(x, w)).length;
    }
    // matched via dedup_aliases in _hay when title/id/tags/purpose had a variant spelling
    if (score === 0 && q.length > 0 && row._hay !== undefined) score = q.filter((w) => row._hay.includes(w)).length;
    if (q.length === 0 || score > 0) {
      const { _hay: _unused, ...clean } = row;
      // an item made for the genre asked for counts a little more than one made for any genre
      const own = Boolean(genre && genres.includes(genre));
      scored.push({ ...clean, genres, score: score + (own && score > 0 ? 2 : 0), own });
    }
  }
  return scored
    .sort((a, b) => b.score - a.score || Number(b.own) - Number(a.own) || a.id.localeCompare(b.id))
    .map(({ own: _own, ...row }) => row);
}

// ------------------------------------------------------------------------------------------------- promote

const timeOf = (k) => k.t;

/**
 * Turn part of a shot into a user item that reproduces it: its keys, timed from the shot's start, become the
 * parameter defaults.
 * @param {{ keys: object, style: string }} shot window.film.keys(id) and the film's style
 * @param {'camera' | 'light' | 'atmosphere' | 'transition'} part
 * @param {{ id: string, title: string, purpose: string, avoid: string, moods?: string[] }} meta
 * @param {{ root?: string }} [o] where the user library is
 */
export function promotePart(shot, part, meta, { root = join(home().root, 'library') } = {}) {
  if (!['camera', 'light', 'atmosphere', 'transition'].includes(part)) throw new Error('promote camera, light, atmosphere or transition');
  for (const k of ['id', 'title', 'purpose', 'avoid']) if (!meta[k]) throw new Error(`promoting needs --${k}`);
  if (!ID.test(meta.id)) throw new Error('the id must be lower-case letters, digits and hyphens');
  const { keys } = shot;
  let params;
  let code;
  const strip = (k) => {
    const { t, at, ...rest } = k;
    return { dt: Math.round((timeOf(k) - keys.start) * 1000) / 1000, ...rest };
  };
  if (part === 'camera' || part === 'light') {
    const list = keys[part];
    if (!list.length) throw new Error(`shot ${keys.id} has no ${part} keys`);
    params = { keys: { type: 'json', default: list.map(strip), help: `the ${part} keys, each dt seconds after the part starts` } };
    code = 'export function apply({ keys }, ctx) {\n  return keys.map(({ dt, ...k }) => ({ ...k, at: ctx.at(dt) }));\n}\n';
  } else if (part === 'atmosphere') {
    if (!keys.atmosphere.length) throw new Error(`shot ${keys.id} has no atmosphere`);
    params = { atmosphere: { type: 'json', default: keys.atmosphere.map((a) => ({ ...a, keys: a.keys.map(strip) })) } };
    code = 'export function apply({ atmosphere }, ctx) {\n  return atmosphere.map((a) => ({ ...a, keys: a.keys.map(({ dt, ...k }) => ({ ...k, at: ctx.at(dt) })) }));\n}\n';
  } else {
    if (!keys.transition) throw new Error(`shot ${keys.id} has no transition`);
    const { kind, dur, means, why } = keys.transition;
    params = { dur: { type: 'number', default: dur, min: 0.2, max: 4 }, means: { type: 'string', default: means }, why: { type: 'string', default: why } };
    code = `export function apply({ dur, means, why }) {\n  return { kind: ${JSON.stringify(kind)}, dur, means, why };\n}\n`;
  }
  const kind = part;
  const item = {
    id: meta.id, kind, title: meta.title, purpose: meta.purpose, avoid: meta.avoid, styles: [shot.style], moods: meta.moods ?? [],
    ...(part === 'transition' ? { means: [keys.transition.means], engine: keys.transition.kind } : {}),
    ...(part === 'atmosphere' ? { bed: meta.bed ?? 'synth:wind' } : {}),
    params, licence: 'MIT', author: 'scenedesk contributors', promotedFrom: `${keys.id}:${part}`,
  };
  const dir = join(root, kind, meta.id);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'item.json'), `${JSON.stringify(item, null, 2)}\n`);
  writeFileSync(join(dir, 'index.js'), `// Promoted from shot ${keys.id} (${part}).\n${code}`);
  return { dir, item };
}

/** Add a sound file to the user library, with its licence. */
export function promoteSound(file, { id, layer, licence, attribution, tags = [] }, { root = join(home().root, 'library') } = {}) {
  if (!ID.test(id ?? '')) throw new Error('the id must be lower-case letters, digits and hyphens');
  const ok = { 'own-cc0': 'CC0-1.0', cc0: 'CC0-1.0', 'cc-by': 'CC-BY-4.0' }[String(licence).toLowerCase()];
  if (!ok) throw new Error(`a sound's licence must be own-cc0, cc0, or cc-by with an attribution, not '${licence}'`);
  if (ok === 'CC-BY-4.0' && !attribution) throw new Error('a CC BY sound needs its attribution');
  const dir = join(root, 'sound', id);
  mkdirSync(dir, { recursive: true });
  const name = `take${file.slice(file.lastIndexOf('.'))}`;
  copyFileSync(file, join(dir, name));
  const item = { id, kind: 'sound', layer: layer ?? 'foley', tags, licence: ok, attribution: attribution ?? '', takes: [{ file: name }] };
  writeFileSync(join(dir, 'item.json'), `${JSON.stringify(item, null, 2)}\n`);
  return { dir, item };
}

// ------------------------------------------------------------------------------------------------- packs

const sha = (buf) => createHash('sha256').update(buf).digest('hex');

function filesUnder(dir, base = dir) {
  const out = [];
  for (const name of readdirSync(dir).sort()) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...filesUnder(p, base));
    else out.push(relative(base, p).split('\\').join('/'));
  }
  return out;
}

/**
 * A .scenedesk-pack (a zip): a manifest with the SHA-256 of every file, the items, and the sounds.
 * @param {string[]} ids items or user sounds
 * @param {string} out
 * @param {{ roots?: object[], name?: string }} [o]
 */
export function packItems(ids, out, { roots = libraryRoots(), name } = {}) {
  const entries = [];
  const manifest = { format: 'scenedesk-pack', version: 1, name: name ?? out.replace(/^.*[\\/]/, '').replace(/\.scenedesk-pack$/, ''), items: [], sounds: [] };
  const userSounds = join(home().root, 'library', 'sound');
  for (const id of ids) {
    let dir;
    let kind;
    if (existsSync(join(userSounds, id, 'item.json'))) {
      dir = join(userSounds, id);
      const s = JSON.parse(readFileSync(join(dir, 'item.json'), 'utf8'));
      if (!SOUND_LICENCES.includes(s.licence) || (s.licence === 'CC-BY-4.0' && !s.attribution)) throw new Error(`${id}: its licence (${s.licence ?? 'none'}) cannot go in a pack; CC0, or CC BY with an attribution`);
      kind = 'sound';
    } else {
      let entry;
      try {
        entry = resolveItem(id, roots);
      } catch {
        throw new Error(`${id}: not in the library, and no sound of that name with a known licence`);
      }
      if (!CODE_LICENCES.includes(entry.item.licence)) throw new Error(`${id}: its licence (${entry.item.licence}) is not MIT`);
      dir = entry.dir;
      kind = entry.item.kind;
    }
    const files = [];
    for (const rel of filesUnder(dir)) {
      const data = readFileSync(join(dir, rel));
      const path = `${kind}/${id}/${rel}`;
      entries.push({ name: path, data });
      files.push({ path, sha256: sha(data) });
    }
    (kind === 'sound' ? manifest.sounds : manifest.items).push({ id, kind, files });
  }
  entries.unshift({ name: 'manifest.json', data: Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`) });
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, writeZip(entries));
  return { out, manifest };
}

/**
 * Verify a pack's hashes and licences, then add it to the user library. A clashing id is installed as
 * <id>~<pack>. Returns the ids as installed.
 */
export function installPack(file, { root = join(home().root, 'library') } = {}) {
  const files = new Map(readZip(readFileSync(file)).map((e) => [e.name, e.data]));
  const manifest = JSON.parse(files.get('manifest.json')?.toString('utf8') ?? 'null');
  if (manifest?.format !== 'scenedesk-pack') throw new Error(`${file} is not a scenedesk pack`);
  const safe = /^[a-z0-9][a-z0-9_.~-]*$/i;
  const installed = [];
  for (const entry of [...manifest.items, ...manifest.sounds]) {
    for (const f of entry.files) {
      const data = files.get(f.path);
      if (!data) throw new Error(`${entry.id}: ${f.path} is missing from the pack`);
      if (sha(data) !== f.sha256) throw new Error(`${entry.id}: ${f.path} does not match its hash`);
      if (f.path.split('/').some((seg) => !safe.test(seg))) throw new Error(`${entry.id}: the path ${f.path} is not allowed`);
    }
    const itemFile = entry.files.find((f) => f.path.endsWith('/item.json'));
    const item = JSON.parse(files.get(itemFile.path).toString('utf8'));
    if (entry.kind === 'sound') {
      if (!SOUND_LICENCES.includes(item.licence) || (item.licence === 'CC-BY-4.0' && !item.attribution)) throw new Error(`${entry.id}: its licence is not CC0 or credited CC BY`);
    } else if (!CODE_LICENCES.includes(item.licence)) throw new Error(`${entry.id}: its licence is not MIT`);
    let id = entry.id;
    if (existsSync(join(root, entry.kind, id))) id = `${entry.id}~${manifest.name.toLowerCase().replace(/[^a-z0-9-]+/g, '-')}`;
    for (const f of entry.files) {
      const rel = f.path.split('/').slice(2).join('/');
      const dest = join(root, entry.kind, id, rel);
      mkdirSync(dirname(dest), { recursive: true });
      let data = files.get(f.path);
      if (rel === 'item.json' && id !== entry.id) data = Buffer.from(`${JSON.stringify({ ...item, id }, null, 2)}\n`);
      writeFileSync(dest, data);
    }
    installed.push(id);
  }
  return installed;
}
