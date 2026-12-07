// Finding real pictures: public-domain paintings, prints and photographs from museums that release their
// collections under CC0, searched by subject. No key is needed and nothing about the user is sent; a search
// sends only its words to the museum named. Each candidate keeps where it came from, and a picture taken into a
// film is imported with that provenance and licence (images/bible.mjs artImport).
//
//   cma  The Cleveland Museum of Art Open Access API (CC0)
//   aic  The Art Institute of Chicago API (public-domain works, CC0)
//   met  The Metropolitan Museum of Art Collection API (Open Access, CC0)
//
// A search writes art/found/<slug>/found.json and a small preview of each candidate, so the agent (or the user)
// can look before taking one.
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { providerConfig } from '../lib/config.mjs';

const AGENT = 'scenedesk (open-access picture search)';

export const SOURCES = {
  cma: {
    museum: 'The Cleveland Museum of Art',
    licence: 'CC0 1.0 (Cleveland Museum of Art Open Access)',
    base: 'https://openaccess-api.clevelandart.org',
    async search(q, limit, base) {
      const url = `${base}/api/artworks/?${new URLSearchParams({ q, cc0: '1', has_image: '1', limit: String(limit) })}`;
      const json = await getJson(url);
      return (json.data ?? []).filter((d) => d.images?.web?.url && d.share_license_status === 'CC0').map((d) => ({
        id: String(d.id),
        title: d.title ?? '',
        artist: (d.creators ?? []).map((c) => c.description).filter(Boolean).join('; '),
        date: d.creation_date ?? '',
        page: d.url ?? `https://clevelandart.org/art/${d.accession_number}`,
        preview: d.images.web.url,
        image: d.images.print?.url ?? d.images.web.url,
        width: d.images.print?.width ?? d.images.web.width ?? null,
        height: d.images.print?.height ?? d.images.web.height ?? null,
        licence: 'CC0 1.0',
      }));
    },
  },
  aic: {
    museum: 'The Art Institute of Chicago',
    licence: 'CC0 1.0 (Art Institute of Chicago public-domain works)',
    base: 'https://api.artic.edu',
    async search(q, limit, base) {
      const params = new URLSearchParams({ q, limit: String(limit), fields: 'id,title,image_id,artist_display,date_display,is_public_domain' });
      params.set('query[term][is_public_domain]', 'true');
      const json = await getJson(`${base}/api/v1/artworks/search?${params}`);
      const iiif = json.config?.iiif_url ?? 'https://www.artic.edu/iiif/2';
      return (json.data ?? []).filter((d) => d.image_id && d.is_public_domain === true).map((d) => ({
        id: String(d.id),
        title: d.title ?? '',
        artist: d.artist_display ?? '',
        date: d.date_display ?? '',
        page: `https://www.artic.edu/artworks/${d.id}`,
        preview: `${iiif}/${d.image_id}/full/843,/0/default.jpg`,
        image: `${iiif}/${d.image_id}/full/1686,/0/default.jpg`,
        width: null,
        height: null,
        licence: 'CC0 1.0',
      }));
    },
  },
  met: {
    museum: 'The Metropolitan Museum of Art',
    licence: 'CC0 1.0 (The Met Open Access)',
    base: 'https://collectionapi.metmuseum.org',
    async search(q, limit, base) {
      // v1.1 is the paginated search (v1/search was retired on 2026-10-01)
      const json = await getJson(`${base}/public/collection/v1.1/search?${new URLSearchParams({ q, hasImages: 'true', limit: String(Math.min(500, limit * 4)) })}`);
      const out = [];
      for (const id of (json.objectIDs ?? []).slice(0, limit * 3)) {
        if (out.length >= limit) break;
        const o = await getJson(`${base}/public/collection/v1/objects/${id}`).catch(() => null);
        if (!o || o.isPublicDomain !== true || !o.primaryImage) continue;
        out.push({
          id: String(o.objectID),
          title: o.title ?? '',
          artist: o.artistDisplayName || o.culture || '',
          date: o.objectDate ?? '',
          page: o.objectURL ?? `https://www.metmuseum.org/art/collection/search/${o.objectID}`,
          preview: o.primaryImageSmall || o.primaryImage,
          image: o.primaryImage,
          width: null,
          height: null,
          licence: 'CC0 1.0',
        });
      }
      return out;
    },
  },
};

async function getJson(url) {
  let res;
  try {
    res = await fetch(url, { headers: { 'User-Agent': AGENT, Accept: 'application/json' } });
  } catch (err) {
    throw new Error(`could not reach ${new URL(url).host} (${err.cause?.code ?? err.message})`);
  }
  if (!res.ok) throw new Error(`${new URL(url).host} answered HTTP ${res.status}`);
  return res.json();
}

async function download(url, file) {
  let res;
  try {
    res = await fetch(url, { headers: { 'User-Agent': AGENT } });
  } catch (err) {
    throw new Error(`could not download ${url} (${err.cause?.code ?? err.message})`);
  }
  if (!res.ok) throw new Error(`${new URL(url).host} answered HTTP ${res.status} for a picture`);
  await writeFile(file, Buffer.from(await res.arrayBuffer()));
  return file;
}

const slugOf = (q) => q.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || `search-${Buffer.from(q).toString('hex').slice(0, 12)}`;
const extOf = (url) => (/\.png(\?|$)/i.test(url) ? 'png' : 'jpg');

/**
 * Search the museums for a subject and download a preview of each candidate.
 * @param {string} query in English: the collections are catalogued in English
 * @param {{ dir: string, sources?: string[], limit?: number, onProgress?: (line: string) => void }} options
 * @returns {Promise<{ folder: string, found: object[], errors: string[] }>}
 */
export async function findPictures(query, { dir, sources = ['cma', 'aic', 'met'], limit = 8, onProgress } = {}) {
  if (!query || !query.trim()) throw new Error('say what to look for');
  const folder = join(dir, slugOf(query));
  await mkdir(folder, { recursive: true });
  const config = providerConfig('museums');
  const found = [];
  const errors = [];
  for (const name of sources) {
    const source = SOURCES[name];
    if (!source) throw new Error(`unknown picture source '${name}'; use ${Object.keys(SOURCES).join(', ')}`);
    try {
      const list = await source.search(query, limit, (config[name] ?? source.base).replace(/\/$/, ''));
      for (const item of list) {
        const preview = join(folder, `${name}-${item.id}.${extOf(item.preview)}`);
        try {
          await download(item.preview, preview);
        } catch (err) {
          errors.push(`${name} ${item.id}: ${err.message}`);
          continue;
        }
        found.push({ n: found.length + 1, source: name, museum: source.museum, ...item, previewFile: preview });
        onProgress?.(`${found.length}. ${source.museum}: ${item.title}${item.artist ? ` — ${item.artist}` : ''}${item.date ? ` (${item.date})` : ''}`);
      }
    } catch (err) {
      errors.push(`${source.museum}: ${err.message}`);
    }
  }
  await writeFile(join(folder, 'found.json'), `${JSON.stringify({ query, searched: new Date().toISOString(), found, errors }, null, 2)}\n`);
  return { folder, found, errors };
}

/**
 * Download the full picture of a candidate from an earlier search.
 * @returns {Promise<{ file: string, item: object, credit: string, source: string, licence: string }>}
 */
export async function fetchFound(folder, n) {
  const index = join(folder, 'found.json');
  if (!existsSync(index)) throw new Error(`${folder} holds no search (found.json)`);
  const { found } = JSON.parse(readFileSync(index, 'utf8'));
  const item = found.find((f) => f.n === Number(n));
  if (!item) throw new Error(`no candidate ${n} in ${folder}; there are ${found.length}`);
  const file = join(folder, `${item.source}-${item.id}-full.${extOf(item.image)}`);
  if (!existsSync(file)) await download(item.image, file);
  const credit = [item.title, item.artist, item.date].filter(Boolean).join(', ') + `. ${item.museum}.`;
  return { file, item, credit, source: item.page, licence: item.licence };
}
