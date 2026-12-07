// Neon Hong Kong cinema nocturnal backdrop, step-dissolve and fade-black transitions.
import { makeCanvas } from '../../../engine/runtime/canvas.js';
import { partial, resample, ring, trace } from '../../../engine/runtime/lines.js';
import { composeShared, easeInOut } from '../../../engine/runtime/sheet.js';

const clamp01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);
export const tint = (tokens, c, fallback) => (c === undefined ? fallback : tokens[c] ?? c);

/** Quantize time for authentic optical step-printing (default 8 fps inside 24 fps render). */
export const stepTime = (t, fps = 8) => Math.floor(Math.max(0, t) * fps) / fps;

/** Nocturnal jade-black ambient backdrop with faint street glow. */
export function makeNight({ w, h, tokens }) {
  const { canvas, ctx } = makeCanvas(Math.max(320, Math.round(w / 2)), Math.max(180, Math.round(h / 2)));
  const cw = canvas.width;
  const ch = canvas.height;
  const bg = ctx.createLinearGradient(0, 0, 0, ch);
  bg.addColorStop(0, tokens.shadow);
  bg.addColorStop(0.55, tokens.paper);
  bg.addColorStop(1, '#071c1b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, cw, ch);
  // subtle wet-street ambient pools
  const pools = [
    [cw * 0.22, ch * 0.34, cw * 0.42, tokens.jade, 0.24],
    [cw * 0.78, ch * 0.4, cw * 0.36, tokens.crimson, 0.12],
    [cw * 0.55, ch * 0.75, cw * 0.4, tokens.amber, 0.1],
  ];
  for (const [x, y, r, col, alpha] of pools) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, cw, ch);
  }
  ctx.globalAlpha = 1;
  return { canvas };
}

export function drawNight(ctx, night, size) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.drawImage(night.canvas, 0, 0, size.w, size.h);
  ctx.restore();
}

export function paintStroke(ctx, points, o, tokens) {
  const width = o.width ?? 2.4;
  const pts = partial(resample(points, 8), o.progress ?? 1);
  if (pts.length < 2) return;
  ctx.save();
  ctx.globalAlpha *= (o.tone ?? 1) * (o.haze?.alpha ?? 1);
  ctx.strokeStyle = tint(tokens, o.color, tokens.ink);
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  if (o.dash) ctx.setLineDash(o.dash);
  trace(ctx, pts);
  ctx.stroke();
  ctx.restore();
}

export function paintMark(ctx, kind, o, tokens, fontFamily) {
  const p = clamp01(o.p ?? 1);
  const { x = 0, y = 0 } = o;
  const base = { haze: o.haze, tone: o.tone ?? 1, width: o.width ?? 2.2 };
  if (kind === 'circle') return paintStroke(ctx, ring(x, y, o.r ?? 50, o.ry ?? (o.r ?? 50), { turns: 1 }), { ...base, color: tint(tokens, o.color, tokens.amber), progress: p }, tokens);
  if (kind === 'underline') return paintStroke(ctx, [[x, y], [o.x2 ?? x + 180, o.y2 ?? y]], { ...base, color: tint(tokens, o.color, tokens.crimson), progress: p }, tokens);
  if (kind === 'dot') {
    if (p <= 0) return;
    ctx.save();
    ctx.globalAlpha *= p;
    ctx.fillStyle = tint(tokens, o.color, tokens.amber);
    ctx.beginPath();
    ctx.arc(x, y, Math.max(1, (o.r ?? 8) * p), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  if (kind === 'seal') {
    if (p <= 0) return;
    const size = o.size ?? 54;
    const word = String(o.text ?? '').slice(0, 6);
    ctx.save();
    ctx.globalAlpha *= p;
    ctx.font = `600 ${size * 0.56}px "${fontFamily}", serif`;
    const tw = Math.max(size * 1.4, ctx.measureText(word).width + size * 0.7);
    const th = size * 1.05;
    ctx.strokeStyle = tokens.crimson;
    ctx.lineWidth = 2.4;
    ctx.strokeRect(x - tw / 2, y - th / 2, tw, th);
    ctx.fillStyle = tokens.ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(word, x, y + 2);
    ctx.restore();
  }
}

export function transitionState(tr, p) {
  return { kind: tr.kind, p, e: easeInOut(p) };
}

export function composeTransition(ctx, a, b, tr, size, tokens) {
  const { w, h } = size;
  const { e, p } = tr;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  if (tr.kind === 'step-dissolve') {
    // optical step-printed crossfade: quantized blend with subtle smeared ghost shift
    const q = Math.floor(e * 8) / 8;
    const drift = Math.sin(Math.PI * clamp01(p)) * w * 0.018;
    ctx.drawImage(a, -drift * 0.5, 0, w, h);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = 0.25 * Math.sin(Math.PI * clamp01(p));
    ctx.drawImage(a, drift, 0, w, h);
    ctx.restore();
    ctx.globalAlpha = q;
    ctx.drawImage(b, drift * (1 - q), 0, w, h);
    ctx.globalAlpha = 1;
    return;
  }
  if (tr.kind === 'fade-black') {
    const black = tokens.shadow ?? '#050b0d';
    ctx.fillStyle = black;
    ctx.fillRect(0, 0, w, h);
    if (e < 0.5) {
      ctx.globalAlpha = 1 - e * 2;
      ctx.drawImage(a, 0, 0);
    } else {
      ctx.globalAlpha = (e - 0.5) * 2;
      ctx.drawImage(b, 0, 0);
    }
    ctx.globalAlpha = 1;
    return;
  }
  composeShared(ctx, a, b, tr, size, tokens);
}
