// Fonts: per-film subsets, and the glyph check that keeps missing characters (tofu) out of a film (§6.11).
//
// A film's fonts are its style's fonts for its language, then its profile's (engine/render/page-settings.mjs).
// subsetFonts() writes <film>/fonts/<family>.ttf holding every character the film can draw: the script, the
// string literals in film.js and the shots, those of the style's engine (a helper's separators and default marks),
// the profile's cards, printable ASCII and CJK punctuation. The page
// loads the subset when it is there, else the whole font. glyphCheck() looks at what was actually drawn.
// Subsets are local render artifacts kept out of git and out/; if ever redistributed standalone, comply with
// SIL OFL 1.1 (include the font's OFL notice and respect Reserved Font Names).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fontMap, filmFonts, subsetName } from '../engine/render/page-settings.mjs';
import { sha256 } from './hash.mjs';
import { libRoot } from './home.mjs';
import { runPython } from './py.mjs';

const FONTINFO = join(import.meta.dirname, 'py', 'fontinfo.py');
const CJK_PUNCTUATION = '，。！？、；：「」『』（）《》〈〉【】…—～·“”‘’';

/** The path of a family's font file in the library. */
export function fontFile(family, libDir = libRoot()) {
  const entry = fontMap(libDir)[family];
  if (!entry) throw new Error(`unknown font family '${family}'; known: ${Object.keys(fontMap(libDir)).join(', ')}`);
  return join(libDir, 'fonts', entry.file);
}

const cmaps = new Map();

/** The code points a family's full font has. */
export async function cmapOf(family, libDir = libRoot()) {
  const file = fontFile(family, libDir);
  if (!cmaps.has(file)) {
    if (!existsSync(file)) throw new Error(`the font file for ${family} is missing; run \`node cli/scenedesk.mjs setup --yes\``);
    cmaps.set(file, runPython(FONTINFO, { op: 'cmap', font: file }).then((r) => new Set(r.codepoints)));
  }
  return cmaps.get(file);
}

// Every string literal in a JavaScript source: '…', "…" and `…` (without ${…} parts).
function literals(source) {
  const out = [];
  const re = /'((?:\\.|[^'\\\n])*)'|"((?:\\.|[^"\\\n])*)"|`((?:\\.|[^`\\])*)`/g;
  for (const m of source.matchAll(re)) out.push((m[1] ?? m[2] ?? m[3] ?? '').replace(/\$\{[^}]*\}/g, ''));
  return out;
}

// The string literals of code, its whole-line comments left out (their prose is never drawn).
const codeLiterals = (source) => literals(source.split('\n').filter((line) => !/^\s*(\/\/|\*|\/\*)/.test(line)).join('\n'));

function filesIn(dir, ext) {
  try {
    return readdirSync(dir).filter((f) => f.endsWith(ext)).map((f) => join(dir, f));
  } catch {
    return [];
  }
}

/** Every character a film can draw. */
export function filmCharacters(film) {
  let text = '';
  const script = film.script ?? {};
  text += script.title ?? '';
  for (const c of script.chapters ?? []) text += c.title ?? '';
  for (const line of script.lines ?? []) text += (line.text ?? '') + (line.screen ?? []).join('');
  text += film.json.title ?? '';
  for (const file of [join(film.dir, 'film.js'), join(film.dir, 'cover.js'), ...filesIn(join(film.dir, 'shots'), '.js')]) {
    if (existsSync(file)) text += literals(readFileSync(file, 'utf8')).join('');
  }
  // what the style's helpers draw on their own: a date stamp's separator, a seal's default character
  if (film.style?.dir) for (const file of filesIn(join(film.style.dir, 'engine'), '.js')) text += codeLiterals(readFileSync(file, 'utf8')).join('');
  if (film.profile) {
    for (const path of Object.values(film.settings.cards ?? {})) {
      const file = join(film.profile.dir, path);
      if (existsSync(file)) text += literals(readFileSync(file, 'utf8')).join('');
    }
    text += Object.values(film.settings.labels ?? {}).join('');
  }
  for (let c = 0x20; c < 0x7f; c++) text += String.fromCodePoint(c);
  if (/^(zh|ja|ko)\b/.test(film.json.language)) text += CJK_PUNCTUATION;
  return new Set([...text.normalize('NFC')].map((ch) => ch.codePointAt(0)).filter((c) => c >= 0x20));
}

/**
 * Write the film's font subsets. A subset made from the same characters is kept, its files untouched. Every
 * command that draws the film's page calls it first (render, build, still, storyboard, cover, preview), so a text
 * changed since the last subset is never drawn in a font that lacks its characters.
 * @param {import('./film.mjs').Film} film
 * @returns {Promise<Record<string, { url: string, codepoints: number, missing: string[] }>>}
 */
export function subsetFonts(film, options = {}) {
  // one at a time per film: checks open the film's page side by side, and each makes sure of the subsets first
  const previous = subsetting.get(film.dir) ?? Promise.resolve();
  const next = previous.then(() => writeSubsets(film, options));
  subsetting.set(film.dir, next.catch(() => {}));
  return next;
}

const subsetting = new Map();

async function writeSubsets(film, { libDir = libRoot() } = {}) {
  const dir = join(film.dir, 'fonts');
  await mkdir(dir, { recursive: true });
  const chars = [...filmCharacters(film)].sort((a, b) => a - b);
  const manifestFile = join(dir, 'manifest.json');
  let manifest = {};
  try {
    manifest = JSON.parse(readFileSync(manifestFile, 'utf8'));
  } catch {
    manifest = {};
  }
  const out = {};
  for (const family of new Set(Object.values(filmFonts(film)))) {
    const source = fontFile(family, libDir);
    const name = subsetName(family);
    const key = sha256(`${source}\0${chars.join(',')}`);
    const target = join(dir, name);
    if (manifest[family]?.key !== key || !existsSync(target)) {
      const r = await runPython(FONTINFO, { op: 'subset', font: source, out: target, codepoints: chars });
      manifest[family] = { key, file: name, codepoints: r.codepoints, missing: r.missing.map((c) => String.fromCodePoint(c)) };
    }
    out[family] = { url: `/fonts/${name}`, codepoints: manifest[family].codepoints, missing: manifest[family].missing };
  }
  // written only when it changes: the render cache keys on the times of the files in fonts/, so a subset made
  // again from the same characters must not look new
  const text = `${JSON.stringify(manifest, null, 2)}\n`;
  let before = null;
  try {
    before = readFileSync(manifestFile, 'utf8');
  } catch {
    before = null;
  }
  if (before !== text) await writeFile(manifestFile, text);
  return out;
}

/**
 * The glyph check: every drawn text whose characters its family lacks.
 * @param {{ id: string, text: string, family: string }[]} samples texts from film.texts(t)
 * @returns {Promise<import('./checks.mjs').CheckResult>}
 */
export async function glyphCheck(samples, { libDir = libRoot(), subsetDir } = {}) {
  const items = [];
  const seen = new Set();
  for (const sample of samples) {
    const family = String(sample.family).replace(/^"|"$/g, '');
    const key = `${sample.id}\0${sample.text}\0${family}`;
    if (seen.has(key)) continue;
    seen.add(key);
    let have;
    try {
      have = await cmapOf(family, libDir);
    } catch (err) {
      items.push({ id: sample.id, text: sample.text, family, missing: [], problem: err.message });
      continue;
    }
    const missing = [...new Set([...sample.text].filter((ch) => /\S/u.test(ch) && !have.has(ch.codePointAt(0))))];
    if (missing.length > 0) {
      items.push({ id: sample.id, text: sample.text, family, missing, fix: 'missing from the font: change the text or the font' });
    } else if (subsetDir) {
      const manifest = existsSync(join(subsetDir, 'manifest.json')) ? JSON.parse(readFileSync(join(subsetDir, 'manifest.json'), 'utf8')) : {};
      if (manifest[family]) {
        // characters the subset lacks although the font has them: the subset is out of date
        const sub = await runPython(FONTINFO, { op: 'cmap', font: join(subsetDir, manifest[family].file) }).then((r) => new Set(r.codepoints));
        const lacking = [...new Set([...sample.text].filter((ch) => /\S/u.test(ch) && !sub.has(ch.codePointAt(0))))];
        if (lacking.length > 0) items.push({ id: sample.id, text: sample.text, family, missing: lacking, fix: 'missing from the subset: rerun the render, which makes it again' });
      }
    }
  }
  return {
    name: 'glyphs',
    status: items.length > 0 ? 'fail' : 'pass',
    summary: items.length > 0 ? `${items.length} text(s) with characters their font lacks: ${items.map((i) => `${i.id} (${i.missing.join('')})`).join(', ')}` : 'every drawn character is in its font',
    items,
  };
}
