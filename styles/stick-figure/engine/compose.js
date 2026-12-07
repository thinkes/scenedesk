// Putting a frame together in the stick-figure style: the paper, a transition between two shots, and the light.
// All of it is plain 2D canvas; the paper is the only thing that moves with the camera, so a pan across an empty
// shot is still seen.
import { rngSeeded } from '../../../engine/runtime/random.js';
import { makeCanvas } from '../../../engine/runtime/canvas.js';

const clamp01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);
const lerp = (a, b, k) => a + (b - a) * k;
const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);

/** What a transition needs: its kind, p (linear) and e (eased). */
export function transitionState(tr, p) {
  const eased = tr.kind === 'slide' || tr.kind === 'zoom-through' || tr.kind === 'wipe' ? easeInOut(p) : p;
  return { kind: tr.kind, p, e: eased };
}

/**
 * The paper: white with a faint, fixed grain, larger than the frame so that it can slide with the camera.
 * @returns {HTMLCanvasElement | OffscreenCanvas}
 */
export function makePaper({ w, h, seed, base }) {
  const pw = Math.round(w * 1.5);
  const ph = Math.round(h * 1.5);
  const { canvas, ctx } = makeCanvas(pw, ph);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, pw, ph);
  const img = ctx.getImageData(0, 0, pw, ph);
  const r = rngSeeded(seed, 'paper');
  for (let i = 0; i < img.data.length; i += 4) {
    const g = Math.round((r.next() - 0.5) * 7);
    img.data[i] += g;
    img.data[i + 1] += g;
    img.data[i + 2] += g;
  }
  ctx.putImageData(img, 0, 0);
  return { canvas, w: pw, h: ph };
}

/** Lay the paper over the frame, shifted by the camera's pan and scaled with its push (the grain wraps). */
export function drawPaper(ctx, paper, size, cam) {
  const { w, h } = size;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const s = cam?.scale ?? 1;
  const vw = w / s;
  const vh = h / s;
  const wrap = (v, range) => ((v % range) + range) % range;
  const sx = wrap((paper.w - vw) / 2 - (cam?.dx ?? 0) / s, paper.w - vw);
  const sy = wrap((paper.h - vh) / 2 - (cam?.dy ?? 0) / s, paper.h - vh);
  ctx.drawImage(paper.canvas, sx, sy, vw, vh, 0, 0, w, h);
}

/** Draw the two shots of a transition onto ctx. `a` leaves, `b` arrives (canvases); tr from transitionState. */
export function composeTransition(ctx, a, b, tr, size, { accent, paper }) {
  const { w, h } = size;
  const { e, p } = tr;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  switch (tr.kind) {
    case 'wipe': {
      // a slanted edge crosses the frame, with a band of the accent along it
      const slant = h * 0.18;
      const x = -slant + (w + 2 * slant) * e;
      ctx.drawImage(a, 0, 0);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(x + slant / 2, 0);
      ctx.lineTo(x - slant / 2, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(b, 0, 0);
      ctx.restore();
      ctx.save();
      ctx.strokeStyle = accent;
      ctx.lineWidth = h * 0.022;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.moveTo(x + slant / 2, 0);
      ctx.lineTo(x - slant / 2, h);
      ctx.stroke();
      ctx.restore();
      return;
    }
    case 'slide': {
      ctx.drawImage(a, -w * e, 0);
      ctx.drawImage(b, w * (1 - e), 0);
      return;
    }
    case 'iris': {
      // a circle opens on the next shot, ringed in the accent: time moving on
      const reach = Math.hypot(w, h) / 2;
      const r = reach * e;
      ctx.drawImage(a, 0, 0);
      ctx.save();
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, Math.max(0.01, r), 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(b, 0, 0);
      ctx.restore();
      if (r > 1 && r < reach * 0.98) {
        ctx.strokeStyle = accent;
        ctx.lineWidth = h * 0.014;
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      return;
    }
    case 'zoom-through': {
      // the old shot rushes toward the viewer and fades; the new one settles from a little farther back
      const sa = lerp(1, 1.7, e);
      const sb = lerp(0.72, 1, e);
      ctx.drawImage(b, (w - w * sb) / 2, (h - h * sb) / 2, w * sb, h * sb);
      ctx.globalAlpha = 1 - e;
      ctx.drawImage(a, (w - w * sa) / 2, (h - h * sa) / 2, w * sa, h * sa);
      ctx.globalAlpha = 1;
      return;
    }
    case 'foreground-pass': {
      // a broad band of paper crosses the frame, and the cut happens behind it
      const band = w * 0.5;
      const x = -band + (w + 2 * band) * p;
      ctx.drawImage(p < 0.5 ? a : b, 0, 0);
      ctx.fillStyle = paper;
      ctx.fillRect(x - band / 2, 0, band, h);
      ctx.strokeStyle = accent;
      ctx.lineWidth = h * 0.012;
      ctx.beginPath();
      ctx.moveTo(x + band / 2, 0);
      ctx.lineTo(x + band / 2, h);
      ctx.stroke();
      return;
    }
    case 'match-cut':
    default: {
      // the link is the picture itself: a short dissolve between two shapes that line up
      ctx.drawImage(a, 0, 0);
      ctx.globalAlpha = clamp01(e);
      ctx.drawImage(b, 0, 0);
      ctx.globalAlpha = 1;
    }
  }
}

/**
 * The light over the finished frame: a warm or cool tint (multiplied, so white paper takes it fully), exposure,
 * soft pools of lamp light, a vignette and a lightning flash.
 */
export function paintLight(ctx, size, light, { warm = '#fbdcae', cool = '#c9d8ee' } = {}) {
  if (!light) return;
  const { w, h } = size;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const warmth = light.warmth ?? 0;
  if (Math.abs(warmth) > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = clamp01(Math.abs(warmth));
    ctx.fillStyle = warmth > 0 ? warm : cool;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
  const stops = (light.exposure ?? 0) + (light.flickerNow ?? 0);
  if (stops < -0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    const k = clamp01(2 ** (stops * 0.55)); // white paper greys quickly: half the stops
    ctx.fillStyle = `rgb(${Math.round(255 * k)},${Math.round(255 * k)},${Math.round(255 * k)})`;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
  for (const pool of light.pools ?? []) {
    if (!(pool.gain > 0)) continue;
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    const g = ctx.createRadialGradient(pool.x, pool.y, 0, pool.x, pool.y, pool.r * 2.2);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.45, 'rgba(255,255,255,0)');
    g.addColorStop(1, `rgba(60,50,40,${clamp01(pool.gain * 0.55)})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
  if ((light.vignette ?? 0) > 0.001) {
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.hypot(w, h) * 0.55);
    const edge = Math.round(255 * (1 - clamp01(light.vignette * 1.1)));
    g.addColorStop(0, 'rgb(255,255,255)');
    g.addColorStop(1, `rgb(${edge},${edge},${edge})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
  const flash = (light.flash ?? 0) + (stops > 0.01 ? stops : 0);
  if (flash > 0.01) {
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = clamp01(flash * 0.45);
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
}

/** The weather in this style: flat marks, drawn on the frame in the colours the style names. */
export function paintAir(ctx, particles, tokens) {
  if (!particles || particles.length === 0) return;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.lineCap = 'round';
  for (const q of particles) {
    if (q.alpha <= 0.003) continue;
    ctx.globalAlpha = Math.min(1, q.alpha);
    switch (q.kind) {
      case 'rain':
        ctx.strokeStyle = tokens.ink3;
        ctx.lineWidth = Math.max(1.2, q.size * 0.4);
        ctx.beginPath();
        ctx.moveTo(q.x, q.y);
        ctx.lineTo(q.x + Math.sin(q.angle) * (q.len ?? q.size * 8), q.y + Math.cos(q.angle) * (q.len ?? q.size * 8));
        ctx.stroke();
        break;
      case 'snow':
        ctx.strokeStyle = tokens.ink4;
        ctx.lineWidth = Math.max(1.5, q.size * 0.3);
        ctx.beginPath();
        ctx.arc(q.x, q.y, Math.max(1.5, q.size * 0.8), 0, Math.PI * 2);
        ctx.stroke();
        break;
      case 'petals':
        ctx.fillStyle = q.item === 'leaf' ? tokens.ink3 : tokens.accent;
        ctx.save();
        ctx.translate(q.x, q.y);
        ctx.rotate(q.angle);
        ctx.beginPath();
        ctx.ellipse(0, 0, q.size, q.size * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        break;
      case 'mist':
      case 'smoke': {
        ctx.save();
        ctx.translate(q.x, q.y);
        ctx.scale(1, q.kind === 'mist' ? 0.16 : 1);
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, q.size);
        g.addColorStop(0, tokens.ink4);
        g.addColorStop(1, `${tokens.ink4}00`);
        ctx.globalAlpha = Math.min(1, q.alpha) * 0.4;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, q.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        break;
      }
      default:
        ctx.fillStyle = tokens.ink4;
        ctx.beginPath();
        ctx.arc(q.x, q.y, Math.max(1, q.size * 0.6), 0, Math.PI * 2);
        ctx.fill();
    }
  }
  ctx.restore();
}
