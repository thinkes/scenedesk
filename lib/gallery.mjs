// Previews of the library's items, and the gallery that shows them (§6.15).
//
// A preview is a short clip of one item at work on its style's code-drawn test art (styles/<style>/gallery.js, in
// the harness of library/gallery/): a transition between two test shots, a camera move over the long view, a light
// or the air over it, a recipe as its short sequence of shots. A sound's preview is its audio with a waveform. Each clip is a small film rendered the
// way every film is (font subsets, pre-render checks, the render queue), then checked for framing, camera speed,
// transitions and flashes.
//
// Previews are kept in <user data>/cache/previews/ under a fingerprint of everything that makes them: the item's
// files and the code they import, the engine, the style and its test art, the techniques and the gallery's harness,
// or a sound's audio. A preview is made once and made again only when one of those changes.
//
// `gallery()` makes the preview of every item in reach and writes <user data>/gallery/index.html: a grid by kind,
// clips that play on hover, sounds that play on click, and for each tile its title, what it is for, when not to use
// it, its parameters, its licence and a line to copy into a film.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { cp, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { resolveSound, packEntry } from '../audio/sounds.mjs';
import { runChecks } from '../checks/index.mjs';
import { detectRaster } from '../engine/render/browser.mjs';
import { prerenderChecks } from '../engine/render/prerender.mjs';
import { renderFilm } from '../engine/render/queue.mjs';
import { runFfmpeg } from './ffmpeg.mjs';
import { loadFilm } from './film.mjs';
import { subsetFonts } from './fonts.mjs';
import { sha256 } from './hash.mjs';
import { home, libRoot } from './home.mjs';
import { buildIndex, libraryRoots, resolveItem } from './library.mjs';
import { writeWav } from './wav.mjs';

/** The size, rate and length of a preview clip. */
export const PREVIEW = Object.freeze({ w: 960, h: 540, fps: 24, seconds: 5 });
/** Raised when the way previews are made changes in a way the fingerprinted files do not show. */
const HARNESS = 1;
/** The kinds in the order the gallery shows them. */
export const GALLERY_KINDS = ['transition', 'camera', 'light', 'atmosphere', 'recipe', 'sound'];
/** The checks a preview must pass besides the pre-render checks. */
const PREVIEW_CHECKS = ['framing', 'camera', 'transitions', 'flashes'];
/** Parameters a preview uses instead of an item's defaults, where the defaults would show nothing. */
const SHOWCASE = { 'recipe/new-chapter': { title: 'Chapter two' } };
const WAVE_POINTS = 120;

const gallerySource = (name) => join(libRoot(), 'library', 'gallery', name);
/** A style's test art for previews. */
const sceneSource = (style) => join(libRoot(), 'styles', style, 'gallery.js');

/** The styles previews can be drawn in: those with test art (styles/<style>/gallery.js). */
export function galleryStyles() {
  const dir = join(libRoot(), 'styles');
  return readdirSync(dir).filter((s) => existsSync(sceneSource(s)) && existsSync(join(dir, s, 'style.json'))).sort();
}
let probed;
/** The machine's raster mode, probed once. */
const machineRaster = async () => (probed ??= (await detectRaster()).raster);
const previewsDir = () => join(home().cache, 'previews');

/** Every .js file under a folder, sorted. */
function scripts(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true })
    .map(String)
    .filter((f) => f.endsWith('.js') && !f.split(sep).includes('node_modules'))
    .map((f) => join(dir, f))
    .sort();
}

/** A module and the relative modules it imports, recursively. */
function moduleClosure(file, seen = new Set()) {
  if (seen.has(file) || !existsSync(file)) return seen;
  seen.add(file);
  for (const m of readFileSync(file, 'utf8').matchAll(/\bfrom\s+['"](\.{1,2}\/[^'"]+)['"]/g)) moduleClosure(resolve(dirname(file), m[1]), seen);
  return seen;
}

/**
 * The fingerprint of an item's preview: its files and the code they import (named relative to the item's library),
 * the engine, the style and its test art, the techniques, the gallery's harness, the parameters shown and the length.
 */
export function fingerprint(entry, { style = 'ink-wash', seconds = PREVIEW.seconds } = {}) {
  const libraryDir = dirname(dirname(entry.dir));
  const own = [join(entry.dir, 'item.json'), ...moduleClosure(join(entry.dir, 'index.js'))].map((f) => [relative(libraryDir, f), f]);
  const shared = [
    ...scripts(join(libRoot(), 'engine', 'runtime')),
    ...scripts(join(libRoot(), 'styles', style, 'engine')),
    join(libRoot(), 'styles', style, 'style.json'),
    ...scripts(join(libRoot(), 'techniques')),
    ...scripts(join(libRoot(), 'library', 'gallery')),
    sceneSource(style),
  ].map((f) => [relative(libRoot(), f), f]);
  const parts = [`harness ${HARNESS}`, `style ${style}`, `seconds ${seconds}`, `size ${PREVIEW.w}x${PREVIEW.h}@${PREVIEW.fps}`, JSON.stringify(showcase(entry.item))];
  for (const [name, file] of [...own, ...shared]) parts.push(`${name.split(sep).join('/')}\n${readFileSync(file, 'utf8')}`);
  return sha256(parts.join('\0'));
}

const showcase = (item) => SHOWCASE[`${item.kind}/${item.id}`] ?? {};

/** A preview kept for a kind and id under another fingerprint: made stale by a change, so removed. */
async function removeStale(kind, id, keep) {
  if (!existsSync(previewsDir())) return;
  for (const name of readdirSync(previewsDir())) {
    if (name.startsWith(`${kind}-${id}-`) && /^[0-9a-f]{16}$/.test(name.slice(kind.length + id.length + 2)) && join(previewsDir(), name) !== keep) {
      await rm(join(previewsDir(), name), { recursive: true, force: true });
    }
  }
}

/** Put a finished preview in place, replacing whatever an interrupted run left. */
async function settle(work, dir, meta) {
  await writeFile(join(work, 'meta.json'), `${JSON.stringify(meta, null, 2)}\n`);
  await rm(dir, { recursive: true, force: true });
  await rename(work, dir);
  await removeStale(meta.kind, meta.id, dir);
  return { ...meta, dir, built: true };
}

const reuse = (dir) => {
  const file = join(dir, 'meta.json');
  return existsSync(file) ? { ...JSON.parse(readFileSync(file, 'utf8')), dir, built: false } : null;
};

/** The timeline of a preview film: one silent line, so the film has a narration track to hang shots on. */
function previewTimeline(seconds) {
  return {
    version: 1, duration: seconds, gaps: { lead: 0.5, line: 0.25, chapter: 0.8, tail: 0.5 },
    chapters: [{ id: 'c1', title: 'Preview', start: 0.5, end: seconds - 0.5 }],
    marks: [],
    lines: [{ id: 'l01', chapter: 'c1', text: 'Preview.', start: 0.5, end: seconds - 0.5, words: [] }],
  };
}

/**
 * The preview of one item: made, or reused when its fingerprint is unchanged.
 * @param {string} id
 * @param {{ kind?: string, style?: string, roots?: object[], raster?: 'gpu' | 'software', seconds?: number, row?: object }} [options]
 * @returns {Promise<object>} the preview's record (meta.json) with `dir` and `built`
 */
export async function previewItem(id, { kind, style: asked, roots = libraryRoots(), raster, seconds = PREVIEW.seconds, row } = {}) {
  if (kind === 'sound' || (!kind && row?.kind === 'sound')) return soundPreview(id, { roots, row });
  let entry;
  try {
    entry = resolveItem(id, roots, kind);
  } catch (err) {
    // an id that is only a sound
    if (!kind && buildIndex(roots).some((r) => r.kind === 'sound' && r.id === id)) return soundPreview(id, { roots });
    throw err;
  }
  // drawn in the style asked for, else in the first of the item's own styles that has test art
  const drawable = galleryStyles();
  const style = asked ?? entry.item.styles.find((s) => drawable.includes(s)) ?? (entry.item.styles.includes('any') ? 'ink-wash' : undefined);
  if (!style || !drawable.includes(style)) {
    throw new Error(`there is no preview of ${entry.item.kind} '${entry.item.id}' in ${style ?? entry.item.styles.join(', ')}: previews are drawn in ${drawable.join(', ')}`);
  }
  const fp = fingerprint(entry, { style, seconds });
  const dir = join(previewsDir(), `${entry.item.kind}-${entry.item.id}-${fp.slice(0, 16)}`);
  const kept = reuse(dir);
  if (kept) return kept;

  const work = `${dir}.building-${process.pid}`;
  await rm(work, { recursive: true, force: true });
  try {
    await mkdir(join(work, 'shots'), { recursive: true });
    const film = {
      name: `preview-${entry.item.kind}-${entry.item.id}`, title: entry.item.title, language: 'en', style, profile: null, preset: '16:9',
      fps: PREVIEW.fps, seed: 7, raster: null, voice: null, size: [PREVIEW.w, PREVIEW.h], images: { provider: null, model: null },
      budget: { images: 0, voice: 0, currency: 'USD' }, checks: {},
    };
    await writeFile(join(work, 'film.json'), `${JSON.stringify(film, null, 2)}\n`);
    await writeFile(join(work, 'timeline.json'), `${JSON.stringify(previewTimeline(seconds), null, 2)}\n`);
    await writeFile(join(work, 'preview.json'), `${JSON.stringify({ kind: entry.item.kind, id: entry.item.id, style, seconds, params: showcase(entry.item) }, null, 2)}\n`);
    await cp(join(libRoot(), 'cli', 'templates', 'film', 'index.html'), join(work, 'index.html'));
    await cp(gallerySource('film.js'), join(work, 'film.js'));
    await cp(sceneSource(style), join(work, 'shots', 'scene.js'));
    // the very item resolved here, in the film's own library, which the film server looks in first
    await cp(entry.dir, join(work, 'library', entry.item.kind, entry.item.id), { recursive: true });

    const loaded = loadFilm(work);
    await subsetFonts(loaded);
    const mode = raster ?? (await machineRaster());
    const pre = await prerenderChecks(work, { raster: mode });
    if (pre.status === 'fail') throw new Error(`the preview of ${entry.item.kind} '${entry.item.id}' fails its pre-render checks: ${pre.summary}`);
    const rendered = await renderFilm({ filmDir: work, raster: mode, workers: 1, encoder: { crf: 24, preset: 'medium' } });
    // checked where every film's picture is (out/picture.mp4), then moved
    const checks = (await runChecks(loadFilm(work), PREVIEW_CHECKS, { write: false })).map(({ name, status, summary }) => ({ name, status, summary }));
    await rename(rendered.out, join(work, 'clip.mp4'));
    const duration = rendered.frames / PREVIEW.fps;
    // the poster: a transition halfway through, anything else once it has had time to act
    const posterAt = duration * (entry.item.kind === 'transition' ? 0.5 : 0.7);
    await runFfmpeg(['-v', 'error', '-y', '-ss', posterAt.toFixed(3), '-i', join(work, 'clip.mp4'), '-frames:v', '1', '-q:v', '4', join(work, 'poster.jpg')]);
    for (const leftover of ['out', 'fonts', 'review']) await rm(join(work, leftover), { recursive: true, force: true });
    return await settle(work, dir, {
      kind: entry.item.kind, id: entry.item.id, title: entry.item.title, purpose: entry.item.purpose, avoid: entry.item.avoid ?? null,
      params: entry.item.params ?? {}, shown: showcase(entry.item), licence: entry.item.licence ?? null, author: entry.item.author ?? null,
      root: entry.root, style, seconds: Math.round(duration * 1000) / 1000, clip: 'clip.mp4', poster: 'poster.jpg', checks, fingerprint: fp,
    });
  } catch (err) {
    await rm(work, { recursive: true, force: true });
    throw err;
  }
}

/** The name a film uses for a sound in the index: user:<id> for the user's own, pack:<id> otherwise. */
const soundName = (id, row) => (row?.root === 'user' || row?.root === 'audio-dir' ? `user:${id}` : `pack:${id}`);

/** A sound's preview: its first take as AAC, and a waveform of it. */
async function soundPreview(rawId, { roots = libraryRoots(), row } = {}) {
  const id = String(rawId).startsWith('user:') ? String(rawId).slice(5) : String(rawId).startsWith('pack:') ? String(rawId).slice(5) : String(rawId);
  const info = row ?? buildIndex(roots, { externalAudio: true }).find((r) => r.kind === 'sound' && r.id === id);
  if (!info) throw new Error(`there is no sound called '${rawId}'; try \`scenedesk library search <words> --kind sound\``);
  const name = soundName(id, info);
  const sound = await resolveSound(name);
  const pcm = sound.takes[0].pcm;
  const fp = sha256(Buffer.concat([Buffer.from(`harness ${HARNESS}\0${name}\0`), Buffer.from(pcm.buffer, pcm.byteOffset, pcm.byteLength)]));
  const safeId = id.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'sound';
  const dir = join(previewsDir(), `sound-${safeId}-${fp.slice(0, 16)}`);
  const kept = reuse(dir);
  if (kept) return kept;
  const work = `${dir}.building-${process.pid}`;
  await rm(work, { recursive: true, force: true });
  try {
    await mkdir(work, { recursive: true });
    writeWav(join(work, 'take.wav'), [pcm]);
    await runFfmpeg(['-v', 'error', '-y', '-i', join(work, 'take.wav'), '-c:a', 'aac', '-b:a', '128k', join(work, 'audio.m4a')]);
    await rm(join(work, 'take.wav'));
    const entry = info.root === 'user' || info.root === 'audio-dir' ? null : packEntry(id)?.entry;
    return await settle(work, dir, {
      kind: 'sound', id, name, title: info.title ?? id, purpose: info.purpose ?? null, layer: info.layer ?? sound.layer ?? null,
      licence: info.licence ?? entry?.licence ?? null, attribution: entry?.attribution ?? null, takes: sound.takes.length, loop: Boolean(sound.loop),
      seconds: Math.round((pcm.length / 48000) * 1000) / 1000, audio: 'audio.m4a', wave: waveform(pcm), root: info.root, fingerprint: fp,
    });
  } catch (err) {
    await rm(work, { recursive: true, force: true });
    throw err;
  }
}

/** The loudest sample in each of WAVE_POINTS stretches of a take, as a share of the loudest of all. */
export function waveform(pcm, points = WAVE_POINTS) {
  const out = new Array(points).fill(0);
  const step = pcm.length / points;
  let top = 0;
  for (let i = 0; i < points; i++) {
    let m = 0;
    for (let j = Math.floor(i * step); j < Math.min(pcm.length, Math.floor((i + 1) * step)); j++) m = Math.max(m, Math.abs(pcm[j]));
    out[i] = m;
    top = Math.max(top, m);
  }
  return out.map((v) => (top > 0 ? Math.round((v / top) * 1000) / 1000 : 0));
}

/**
 * The gallery: the preview of every item in reach (of one style, and of the kinds asked for), then the page.
 * A preview that cannot be made is shown as such, with its error, and counted.
 * @param {{ style?: string, kinds?: string[], roots?: object[], raster?: 'gpu' | 'software', seconds?: number, out?: string,
 *   onProgress?: (p: { done: number, total: number, row: object, preview?: object, error?: Error }) => void }} [options]
 */
export async function gallery({ style = 'ink-wash', kinds = GALLERY_KINDS, roots = libraryRoots(), raster, seconds = PREVIEW.seconds, out = join(home().root, 'gallery', 'index.html'), onProgress } = {}) {
  for (const k of kinds) if (!GALLERY_KINDS.includes(k)) throw new Error(`there is no kind called '${k}'; there are ${GALLERY_KINDS.join(', ')}`);
  const rows = galleryRows({ style, kinds, roots });
  const tiles = [];
  for (const [i, row] of rows.entries()) {
    try {
      const preview = await previewItem(row.id, { kind: row.kind, style, roots, raster, seconds, row });
      tiles.push({ row, preview });
      onProgress?.({ done: i + 1, total: rows.length, row, preview });
    } catch (error) {
      tiles.push({ row, error: String(error.message ?? error) });
      onProgress?.({ done: i + 1, total: rows.length, row, error });
    }
  }
  await mkdir(dirname(out), { recursive: true });
  const template = await readFile(gallerySource('page.html'), 'utf8');
  await writeFile(out, galleryPage(template, tiles, { style, base: dirname(out) }));
  return { file: out, tiles, made: tiles.filter((t) => t.preview?.built).length, failed: tiles.filter((t) => t.error).length };
}

// ------------------------------------------------------------------------------------------------ the page

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const KIND_TITLES = { transition: 'Transitions', camera: 'Camera', light: 'Light', atmosphere: 'Weather and air', recipe: 'Shot recipes', sound: 'Sounds' };

/** A path from the gallery page to a file, for an attribute. */
const href = (base, file) => esc(relative(base, file).split(sep).map(encodeURIComponent).join('/'));

/** The parameters with their values in the preview, as code. */
function paramsCode(preview) {
  const values = Object.entries(preview.params ?? {}).map(([name, spec]) => [name, preview.shown?.[name] ?? spec.default]);
  return values.length ? `{ ${values.map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join(', ')} }` : '{}';
}

/** The line to copy into a film for an item. */
export function usageSnippet(preview) {
  if (preview.kind === 'sound') return `"sound": { "cues": { "<event>": { "sound": "${preview.name}", "gainDb": -18 } } }`;
  const call = `await usePreset('${preview.kind}', '${preview.id}', ${paramsCode(preview)}, part('l03', 'l05'))`;
  if (preview.kind === 'recipe') return `const { shots } = ${call};`;
  return `${preview.kind}: ${call},`;
}

function paramsList(params) {
  const rows = Object.entries(params ?? {}).map(([name, spec]) => {
    const range = spec.options ? spec.options.join(' | ') : spec.min !== undefined || spec.max !== undefined ? `${spec.min ?? ''}–${spec.max ?? ''}` : spec.type;
    return `<li><code>${esc(name)}</code> ${esc(JSON.stringify(spec.default))} <span class="range">(${esc(range)})</span>${spec.help ? ` ${esc(spec.help)}` : ''}</li>`;
  });
  return rows.length ? `<ul class="params">${rows.join('')}</ul>` : '';
}

function waveSvg(wave) {
  const n = wave.length;
  const top = wave.map((v, i) => `${i},${(20 - v * 19).toFixed(1)}`);
  const bottom = wave.map((_, i) => `${n - 1 - i},${(20 + wave[n - 1 - i] * 19).toFixed(1)}`);
  const points = [...top, ...bottom];
  return `<svg class="wave" viewBox="0 0 ${n - 1} 40" preserveAspectRatio="none" aria-hidden="true"><polygon points="${points.join(' ')}"/></svg>`;
}

function tile({ row, preview, error }, base) {
  const title = esc(preview?.title ?? row.title);
  const label = `${esc(row.kind)} · ${esc(row.id)}`;
  if (error) return `<article class="tile failed"><div class="media"><p>no preview: ${esc(error)}</p></div><h3>${title}</h3><p class="id">${label}</p></article>`;
  const p = preview;
  const media = p.kind === 'sound'
    ? `<button class="media sound" type="button" aria-label="play ${title}">${waveSvg(p.wave)}<audio preload="none" src="${href(base, join(p.dir, p.audio))}"></audio><span class="len">${p.seconds.toFixed(1)} s${p.loop ? ' · loop' : ''}</span></button>`
    : `<div class="media"><video muted loop playsinline preload="none" poster="${href(base, join(p.dir, p.poster))}" src="${href(base, join(p.dir, p.clip))}"></video></div>`;
  const failing = (p.checks ?? []).filter((c) => c.status === 'fail');
  return [
    `<article class="tile" id="${esc(`${p.kind}-${p.id}`)}" data-kind="${esc(p.kind)}">`,
    media,
    `<h3>${title}</h3><p class="id">${label}${p.layer ? ` · ${esc(p.layer)}` : ''}</p>`,
    p.purpose ? `<p>${esc(p.purpose)}</p>` : '',
    p.avoid ? `<p class="avoid">Not for: ${esc(p.avoid)}</p>` : '',
    paramsList(p.params),
    `<pre><code>${esc(usageSnippet(p))}</code></pre>`,
    `<p class="licence">${esc([p.licence, p.attribution ?? p.author].filter(Boolean).join(' · ') || 'licence not stated')}</p>`,
    failing.length ? `<p class="checks">checks: ${failing.map((c) => esc(`${c.name}: ${c.summary}`)).join('; ')}</p>` : '',
    '</article>',
  ].join('');
}

/** The gallery page from its template and the tiles. */
export function galleryPage(template, tiles, { style, base }) {
  const sections = GALLERY_KINDS.map((kind) => {
    const list = tiles.filter((t) => t.row.kind === kind);
    if (list.length === 0) return '';
    return `<section id="${kind}"><h2>${esc(KIND_TITLES[kind])} <span class="count">${list.length}</span></h2><div class="grid">${list.map((t) => tile(t, base)).join('')}</div></section>`;
  }).join('\n');
  const nav = GALLERY_KINDS.filter((k) => tiles.some((t) => t.row.kind === k)).map((k) => `<a href="#${k}">${esc(KIND_TITLES[k])}</a>`).join('');
  return template
    .replace('{{style}}', esc(style))
    .replace('{{count}}', String(tiles.length))
    .replace('{{nav}}', nav)
    .replace('{{sections}}', sections);
}

/** Every entry the gallery would show (for `library gallery --list` and tests). */
export const galleryRows = ({ style = 'ink-wash', kinds = GALLERY_KINDS, roots = libraryRoots() } = {}) =>
  buildIndex(roots).filter((r) => kinds.includes(r.kind) && (r.styles ?? []).some((s) => s === style || s === 'any'));
