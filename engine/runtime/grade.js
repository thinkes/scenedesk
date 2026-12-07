// Cinematic post-processing for sheet styles: deterministic colour split-toning, 16mm/35mm film grain,
// vignette, widescreen letterboxing, foreground framing occlusions (doorframe, venetian blinds, rain glass),
// and optical step-printing motion echo. Every operation is a pure function of (t, seed, size).
import { makeCanvas } from './canvas.js';
import { rngSeeded } from './random.js';

const clamp01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);

const grainCache = new Map();

function grainTile(seed) {
  const key = String(seed ?? 0);
  if (grainCache.has(key)) return grainCache.get(key);
  const n = 192;
  const { canvas, ctx } = makeCanvas(n, n);
  const img = ctx.createImageData(n, n);
  const r = rngSeeded(seed ?? 0, 'film-grain');
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.round(128 + (r.next() + r.next() - 1) * 90);
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  grainCache.set(key, canvas);
  return canvas;
}

/** Named cinematic colour-grading presets. */
export const GRADE_PRESETS = Object.freeze({
  'neon-hk': { shadow: '#0b2c2a', highlight: '#ff7048', strength: 0.24, vignette: 0.36, grain: 0.06 },
  'golden-hour': { shadow: '#1f3644', highlight: '#f7b25a', strength: 0.22, vignette: 0.18, grain: 0.035 },
  'blue-hour': { shadow: '#101d35', highlight: '#9fc1e3', strength: 0.24, vignette: 0.22, grain: 0.035 },
  'editorial-35mm': { shadow: '#26201a', highlight: '#f8ecd9', strength: 0.08, vignette: 0.12, grain: 0.045 },
  'bleach-bypass': { shadow: '#1a2024', highlight: '#dfe5e8', strength: 0.18, vignette: 0.28, grain: 0.06 },
  noir: { bw: true, shadow: '#090a0d', highlight: '#f2f4f7', strength: 0.16, vignette: 0.45, grain: 0.07 },
});

/** Deterministic split-tone colour wash (shadow multiply + highlight soft screen). */
export function applySplitTone(ctx, size, { shadow, highlight, strength = 0.2 } = {}) {
  const { w, h } = size;
  const s = clamp01(strength);
  if (s <= 0) return;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (shadow) {
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = s * 0.65;
    ctx.fillStyle = shadow;
    ctx.fillRect(0, 0, w, h);
  }
  if (highlight) {
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = s * 0.38;
    ctx.fillStyle = highlight;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();
}

/** Desaturate the canvas to monochrome (e.g. film-noir) without external shaders. */
export function applyMonochrome(ctx, size, strength = 1) {
  const s = clamp01(strength);
  if (s <= 0) return;
  const { w, h } = size;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'saturation';
  ctx.globalAlpha = s;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

/** Deterministic tiled film grain whose phase steps cleanly at `fps` (default 12 fps for 35mm feel). */
export function applyFilmGrain(ctx, size, { seed = 0, t = 0, amount = 0.05, fps = 12 } = {}) {
  const a = clamp01(amount);
  if (a <= 0) return;
  const { w, h } = size;
  const tile = grainTile(seed);
  const frame = Math.floor(Math.max(0, t) * fps);
  const r = rngSeeded(seed, 'grain-off', frame);
  const ox = Math.floor(r.next() * tile.width);
  const oy = Math.floor(r.next() * tile.height);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const pat = ctx.createPattern(tile, 'repeat');
  if (pat) {
    pat.setTransform(new DOMMatrix().translate(-ox, -oy));
    ctx.globalCompositeOperation = 'overlay';
    ctx.globalAlpha = a;
    ctx.fillStyle = pat;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();
}

/** Smooth cinematic edge vignette. */
export function applyVignette(ctx, size, { strength = 0.3, color = '#000000', inner = 0.32 } = {}) {
  const s = clamp01(strength);
  if (s <= 0) return;
  const { w, h } = size;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * inner, w / 2, h / 2, Math.hypot(w, h) * 0.56);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, color);
  ctx.globalAlpha = s;
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

/**
 * Widescreen cinema letterbox bars (e.g. 2.39:1 scope or 1.85:1). Returns the pixel height of each bar.
 */
export function applyLetterbox(ctx, size, { aspect = 2.39, color = '#07080a', p = 1 } = {}) {
  const { w, h } = size;
  const current = w / h;
  if (aspect <= current + 0.02 || p <= 0) return { bar: 0 };
  const activeH = w / aspect;
  const bar = Math.round(((h - activeH) / 2) * clamp01(p));
  if (bar <= 0) return { bar: 0 };
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, w, bar);
  ctx.fillRect(0, h - bar, w, bar);
  ctx.restore();
  return { bar };
}

/**
 * Foreground voyeuristic framing occlusions:
 *  - 'doorframe': dark out-of-focus foreground pillar along one edge (Wong Kar-wai)
 *  - 'blinds': diagonal venetian blind shadow slats (Film Noir / Neon HK)
 *  - 'rain-glass': vertical glassy streaks and bokeh drops on a foreground pane
 */
export function applyOcclusion(ctx, size, { kind, alpha = 0.5, color = '#060a0c', side = 'left', count = 9, t = 0, seed = 0 } = {}) {
  const a = clamp01(alpha);
  if (!kind || a <= 0) return;
  const { w, h } = size;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (kind === 'doorframe') {
    const bw = w * 0.16;
    const x0 = side === 'right' ? w - bw : 0;
    const g = ctx.createLinearGradient(side === 'right' ? w : 0, 0, side === 'right' ? w - bw : bw, 0);
    g.addColorStop(0, color);
    g.addColorStop(0.75, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = a;
    ctx.fillStyle = g;
    ctx.fillRect(x0, 0, bw, h);
  } else if (kind === 'blinds') {
    ctx.globalAlpha = a * 0.72;
    ctx.fillStyle = color;
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-0.14);
    const span = Math.hypot(w, h);
    const step = span / Math.max(4, count);
    for (let y = -span / 2; y < span / 2; y += step) {
      ctx.fillRect(-span / 2, y, span, step * 0.42);
    }
  } else if (kind === 'rain-glass') {
    const r = rngSeeded(seed, 'rain-glass');
    ctx.strokeStyle = 'rgba(220, 240, 245, 0.22)';
    ctx.fillStyle = 'rgba(235, 248, 250, 0.25)';
    ctx.globalAlpha = a;
    for (let i = 0; i < 28; i++) {
      const rx = r.next() * w;
      const speed = 35 + r.next() * 55;
      const ry = ((r.next() * h + t * speed) % (h + 120)) - 60;
      const len = 18 + r.next() * 48;
      ctx.lineWidth = 1.2 + r.next() * 1.4;
      ctx.beginPath();
      ctx.moveTo(rx, ry - len);
      ctx.lineTo(rx, ry);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(rx, ry, 2 + r.next() * 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/**
 * Deterministic optical step-printing smear: composites decaying offset echoes of a source canvas.
 */
export function applyStepSmear(ctx, source, size, { dx = 18, dy = 0, copies = 3, decay = 0.42 } = {}) {
  if (!source || copies <= 0) return;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'screen';
  let alpha = decay;
  for (let i = 1; i <= copies; i++) {
    ctx.globalAlpha = alpha;
    ctx.drawImage(source, dx * i, dy * i, size.w, size.h);
    alpha *= decay;
  }
  ctx.restore();
}

/**
 * Compose a complete grade pass from either a preset name or explicit options.
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ w: number, h: number }} size
 * @param {object} [opts]
 */
export function applyGrade(ctx, size, opts = {}) {
  if (!opts) return { bar: 0 };
  const base = typeof opts.preset === 'string' ? GRADE_PRESETS[opts.preset] ?? {} : {};
  const g = { ...base, ...opts };
  if (g.bw) applyMonochrome(ctx, size, typeof g.bw === 'number' ? g.bw : 1);
  if (g.shadow || g.highlight) applySplitTone(ctx, size, g);
  if (g.occlusion) applyOcclusion(ctx, size, { ...g.occlusion, t: g.t ?? 0, seed: g.seed ?? 0 });
  if (g.vignette) applyVignette(ctx, size, { strength: g.vignette });
  if (g.grain) applyFilmGrain(ctx, size, { seed: g.seed ?? 0, t: g.t ?? 0, amount: g.grain, fps: g.grainFps ?? 12 });
  return g.letterbox ? applyLetterbox(ctx, size, typeof g.letterbox === 'number' ? { aspect: g.letterbox } : g.letterbox) : { bar: 0 };
}
