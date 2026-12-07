// Image checks (§6.9): every picture made for a film is read for text (a generated picture must not carry
// letters, numbers or a signature), and measured against the style: a cut-out must sit on a clean, flat
// background so it can be keyed, and its colours must stay near the style's palette.
import { join } from 'node:path';
import { libRoot } from '../lib/home.mjs';
import { runPython } from '../lib/py.mjs';

const STATS = join(import.meta.dirname, 'py', 'imagestats.py');
const NOTEXT = join(import.meta.dirname, 'py', 'notext.py');

/** Measure a picture: { background, cleanBorder, paletteP90, transparentShare }. */
export const imageStats = (png, palette = [], alphaMin = 0.5) => runPython(STATS, { op: 'stats', in: png, palette, alphaMin });

/** Colour-to-alpha against the picture's own background: { background, cleanBorder }. */
export const keyImage = (png, out, floor = 0.02) => runPython(STATS, { op: 'key', in: png, out, floor });

/** Cover-fit and centre-crop a picture to exactly w × h, optionally flattened onto a colour. */
export const fitImage = (png, out, w, h, background = null) => runPython(STATS, { op: 'fit', in: png, out, w, h, background });

/** A picture's size: { w, h }. */
export const imageSize = (file) => runPython(STATS, { op: 'size', in: file });

/** Text found in a picture: { boxes: [{ text, score, box }] }. */
export const findText = (png, { minScore = 0.6, minHeight = 0.012 } = {}) => runPython(NOTEXT, { in: png, lib: libRoot(), minScore, minHeight });

/**
 * Check a picture.
 * @param {string} png
 * @param {{ checks?: { cleanBorder?: number, paletteP90?: number, notext?: { minScore?: number, minHeight?: number } },
 *   palette?: string[], cutout?: boolean, text?: boolean }} [options] cutout: the picture will be keyed, so its
 *   background must be clean; text: false skips the text check (found pictures may carry an inscription)
 * @returns {Promise<{ ok: boolean, items: { check: 'notext' | 'background' | 'palette', ok: boolean, detail: string }[], stats: object }>}
 */
export async function checkImage(png, { checks = {}, palette = [], cutout = true, text = true } = {}) {
  const [stats, found] = await Promise.all([imageStats(png, palette), text ? findText(png, checks.notext) : Promise.resolve({ boxes: [] })]);
  const items = [];
  if (text) {
    items.push({
      check: 'notext',
      ok: found.boxes.length === 0,
      detail: found.boxes.length === 0 ? 'no text found' : `text found: ${found.boxes.map((b) => JSON.stringify(b.text)).join(', ')}`,
    });
  }
  if (cutout && typeof checks.cleanBorder === 'number') {
    const ok = stats.cleanBorder >= checks.cleanBorder;
    items.push({ check: 'background', ok, detail: `${Math.round(stats.cleanBorder * 100)} % of the border is the flat background (needs ${Math.round(checks.cleanBorder * 100)} %)` });
  }
  if (palette.length > 0 && typeof checks.paletteP90 === 'number') {
    const ok = stats.paletteP90 <= checks.paletteP90;
    items.push({ check: 'palette', ok, detail: `90 % of the picture is within ΔE ${stats.paletteP90.toFixed(1)} of the palette (allowed ${checks.paletteP90})` });
  }
  return { ok: items.every((i) => i.ok), items, stats, text: found.boxes };
}
