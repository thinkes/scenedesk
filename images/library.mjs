// The asset library (§6.9): every picture made or imported, kept once by its content, with where it came from.
//
//   <user data>/assets/<id:2>/<id>.png and <id>.json   id = sha256 of the PNG's bytes
//   <user data>/cache/images/<requestKey>.json         { assets: [ids], response }
//
// A film uses an asset by name: art/assets/<name>.png, listed in art/manifest.json.
import { existsSync, readFileSync } from 'node:fs';
import { copyFile, mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { sha256 } from '../lib/hash.mjs';
import { home } from '../lib/home.mjs';
import { normalizeRequest, requestKey } from './request.mjs';
import { runAdapter } from './run.mjs';

const NAME = /^[a-z0-9][a-z0-9_-]*$/;

async function writeJsonAtomic(file, value) {
  await mkdir(dirname(file), { recursive: true });
  const temp = `${file}.${process.pid}.${Math.random().toString(36).slice(2)}.tmp`;
  await writeFile(temp, `${JSON.stringify(value, null, 2)}\n`);
  await rename(temp, file);
}

/** Where an asset lives. */
export function assetPaths(id) {
  const dir = join(home().assets, id.slice(0, 2));
  return { png: join(dir, `${id}.png`), json: join(dir, `${id}.json`) };
}

/** An asset's record, or null. */
export function getAsset(id) {
  const { png, json } = assetPaths(id);
  if (!existsSync(png) || !existsSync(json)) return null;
  return { id, path: png, record: JSON.parse(readFileSync(json, 'utf8')) };
}

/**
 * Keep a picture in the library. The same bytes are one asset; a second record for them adds to `uses`.
 * @param {string} png
 * @param {object} record { prompt, avoid, references, provider, model, size, cost, terms, requestKey, checks, source?, licence? }
 * @returns {Promise<string>} the asset id
 */
export async function addAsset(png, record) {
  const bytes = await readFile(png);
  const id = sha256(bytes);
  const { png: target, json } = assetPaths(id);
  await mkdir(dirname(target), { recursive: true });
  if (!existsSync(target)) {
    const temp = `${target}.${process.pid}.tmp`;
    await writeFile(temp, bytes);
    await rename(temp, target);
  }
  const existing = existsSync(json) ? JSON.parse(await readFile(json, 'utf8')) : null;
  await writeJsonAtomic(json, existing ? { ...existing, ...pick(record, ['checks']), uses: (existing.uses ?? 1) + 1 } : { ...record, created: new Date().toISOString(), uses: 1 });
  return id;
}

const pick = (o, keys) => Object.fromEntries(keys.filter((k) => o[k] !== undefined).map((k) => [k, o[k]]));

const requestFile = (key) => join(home().cache, 'images', `${key}.json`);

/** The cached result of a request, or null. */
export function cachedRequest(key) {
  const file = requestFile(key);
  if (!existsSync(file)) return null;
  const entry = JSON.parse(readFileSync(file, 'utf8'));
  return entry.assets.every((id) => getAsset(id)) ? entry : null;
}

/**
 * A request served from the cache, or made and cached.
 * @param {string} provider
 * @param {object} req
 * @param {{ timeoutMs?: number, logDir?: string, extra?: object }} [options] extra: added to each asset's record
 * @returns {Promise<{ assets: string[], cached: boolean, key: string, response?: object }>}
 */
export async function generateCached(provider, req, { timeoutMs, logDir, extra = {} } = {}) {
  const r = normalizeRequest(req);
  const key = requestKey(provider, r);
  const hit = cachedRequest(key);
  if (hit) return { assets: hit.assets, cached: true, key, response: hit.response };
  const outDir = r.outDir ?? join(home().cache, 'images', 'out', key);
  const response = await runAdapter(provider, { ...r, outDir }, { timeoutMs, logFile: logDir ? join(logDir, `${key}.log`) : undefined });
  const assets = [];
  for (const image of response.images) {
    assets.push(await addAsset(image.path, {
      prompt: r.prompt, avoid: r.avoid, references: r.references, provider, model: response.model, size: r.size,
      cost: response.cost ?? null, terms: response.terms ?? null, transparent: Boolean(response.transparent), requestKey: key, ...extra,
    }));
  }
  const { images: _drop, ...rest } = response;
  await writeJsonAtomic(requestFile(key), { assets, response: rest, created: new Date().toISOString() });
  return { assets, cached: false, key, response: rest };
}

/** The film's art manifest: { assets: { name: { file, id, role, purpose, … } } }. */
export function readManifest(film) {
  const file = join(film.dir, 'art', 'manifest.json');
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { assets: {} };
}

/**
 * Put a library asset into a film under a name.
 * @param {{ dir: string }} film
 * @param {string} name
 * @param {string} id
 * @param {{ role?: string, purpose?: string, file?: string, keyed?: boolean }} [meta] file: a processed copy
 *   (a keyed cut-out) to use instead of the library's picture
 */
export async function useAsset(film, name, id, meta = {}) {
  if (!NAME.test(name)) throw new Error(`asset names are lower-case letters, digits, - and _: '${name}'`);
  const asset = getAsset(id);
  if (!asset) throw new Error(`no asset ${id} in the library`);
  const target = join(film.dir, 'art', 'assets', `${name}.png`);
  await mkdir(dirname(target), { recursive: true });
  await copyFile(meta.file ?? asset.path, target);
  const manifest = readManifest(film);
  manifest.assets ??= {};
  const { file: _f, ...rest } = meta;
  const r = asset.record;
  manifest.assets[name] = {
    file: `assets/${name}.png`, id, ...rest,
    provider: r.provider ?? null, model: r.model ?? null, source: r.source ?? null, licence: r.licence ?? null, terms: r.terms ?? null,
  };
  await writeJsonAtomic(join(film.dir, 'art', 'manifest.json'), manifest);
  return target;
}
