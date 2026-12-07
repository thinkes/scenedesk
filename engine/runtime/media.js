// Runtime video clip loader for the film page: reads media/manifest.json and decodes pre-extracted
// deterministic JPEG frame sequences so `kit.clip()` renders any frame synchronously as a pure function of t.

const pad5 = (n) => String(n).padStart(5, '0');

async function loadImage(url) {
  const img = new Image();
  img.src = url;
  try {
    await img.decode();
  } catch {
    throw new Error(`media frame failed to decode: ${url}`);
  }
  return img;
}

/**
 * Load all clips listed in `media/manifest.json`. Missing manifest is fine (returns an empty Map).
 * Frames are loaded in bounded batches so Chromium never exhausts socket limits.
 * @param {string} [base]
 * @returns {Promise<Map<string, { meta: object, frames: HTMLImageElement[] }>>}
 */
export async function loadMedia(base = './media/', { hasManifest = true } = {}) {
  const clips = new Map();
  if (!hasManifest) return clips;
  let manifest;
  try {
    const res = await fetch(new URL('manifest.json', new URL(base, document.baseURI)), { cache: 'no-store' });
    if (!res.ok) return clips;
    manifest = await res.json();
  } catch {
    return clips;
  }
  const entries = Object.values(manifest.clips ?? {});
  for (const meta of entries) {
    if (!meta?.name || !meta.framesDir || !meta.frameCount) continue;
    const frames = new Array(meta.frameCount);
    const BATCH = 16;
    for (let start = 0; start < meta.frameCount; start += BATCH) {
      const end = Math.min(meta.frameCount, start + BATCH);
      const jobs = [];
      for (let i = start; i < end; i++) {
        const url = new URL(`../${meta.framesDir}/f${pad5(i + 1)}.jpg`, new URL(base, document.baseURI)).href;
        jobs.push(loadImage(url).then((img) => { frames[i] = img; }));
      }
      await Promise.all(jobs);
    }
    clips.set(meta.name, { meta, frames });
  }
  return clips;
}

/** Resolve the exact deterministic frame image for time `t` inside a clip. */
export function frameOfClip(clip, { t = 0, in: inSec = 0, rate = 1, loop = false, stepFps = 0 } = {}) {
  if (!clip || !clip.frames.length) return null;
  const fps = clip.meta.fps || 24;
  const localT = stepFps > 0 ? Math.floor(Math.max(0, t) * stepFps) / stepFps : Math.max(0, t);
  const raw = Math.floor((inSec + localT * rate) * fps);
  const n = clip.frames.length;
  const idx = loop ? ((raw % n) + n) % n : Math.max(0, Math.min(n - 1, raw));
  return clip.frames[idx];
}
