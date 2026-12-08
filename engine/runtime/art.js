// The film's art, loaded once at ready so every frame can draw it synchronously: the images listed in
// art/manifest.json (art/assets/<name>.png), plus any a film draws in code with defineArt().
import { makeCanvas } from './canvas.js';

const codeArt = new Map(); // name → { w, h, draw }

/**
 * Art drawn by code: a picture made once, at ready, by draw(ctx, w, h), and then used like any asset. Call it
 * at the top level of film.js or a shot module.
 * @param {string} name
 * @param {number} w
 * @param {number} h
 * @param {(ctx: CanvasRenderingContext2D, w: number, h: number) => void} draw
 */
export function defineArt(name, w, h, draw) {
  codeArt.set(name, { w, h, draw });
}

/**
 * Load the manifest's images and draw the code art.
 * @param {string} [base] the folder of manifest.json, relative to the page
 * @returns {Promise<Map<string, CanvasImageSource & { width: number, height: number }>>}
 */
export async function loadArt(base = './art/', { hasManifest = true } = {}) {
  const art = new Map();
  let manifest = {};
  if (hasManifest) try {
    const res = await fetch(new URL('manifest.json', new URL(base, document.baseURI)), { cache: 'no-store' });
    if (res.ok) manifest = await res.json();
  } catch {
    manifest = {};
  }
  const entries = Object.entries(manifest.assets ?? manifest);
  await Promise.all(
    entries.map(async ([name, entry]) => {
      if (!entry || typeof entry.file !== 'string') return;
      const img = new Image();
      img.src = new URL(entry.file, new URL(base, document.baseURI)).href;
      try {
        await img.decode();
      } catch {
        throw new Error(`art '${name}' (${entry.file}) did not load`);
      }
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      const { canvas, ctx } = makeCanvas(w, h);
      ctx.drawImage(img, 0, 0);
      art.set(name, canvas);
    }),
  );
  for (const [name, { w, h, draw }] of codeArt) {
    const { canvas, ctx } = makeCanvas(w, h);
    draw(ctx, w, h);
    art.set(name, canvas);
  }
  return art;
}
