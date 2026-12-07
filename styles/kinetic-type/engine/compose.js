// Kinetic typography board, geometric pen/marks, and crisp commercial transitions.
import { makeCanvas } from '../../../engine/runtime/canvas.js';
import { partial, resample, ring, trace } from '../../../engine/runtime/lines.js';
import { composeShared, easeInOut } from '../../../engine/runtime/sheet.js';

const clamp01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);
export const tint = (tokens, c, fallback) => (c === undefined ? fallback : tokens[c] ?? c);

/** Subtle Swiss modular grid tile with crisp intersection ticks on the obsidian studio board. */
export function makeBoard({ h, tokens }) {
  const step = Math.max(48, Math.round(h / 12));
  const tile = makeCanvas(step, step);
  const c = tile.ctx;
  c.fillStyle = tokens.paper;
  c.fillRect(0, 0, step, step);
  c.strokeStyle = tokens.grid;
  c.globalAlpha = 0.65;
  c.lineWidth = 1.2;
  c.beginPath();
  c.moveTo(0.5, 0);
  c.lineTo(0.5, step);
  c.moveTo(0, 0.5);
  c.lineTo(step, 0.5);
  c.stroke();
  // tiny crisp Swiss registration dot at each intersection
  c.fillStyle = tokens.ink3 ?? '#8c94a3';
  c.globalAlpha = 0.55;
  c.fillRect(0, 0, 2.5, 2.5);
  return { tile: tile.canvas, patterns: new WeakMap() };
}

export function drawBoard(ctx, sheet, size, cam, tokens) {
  let pat = sheet.patterns.get(ctx);
  if (!pat) {
    pat = ctx.createPattern(sheet.tile, 'repeat');
    sheet.patterns.set(ctx, pat);
  }
  const s = cam?.scale ?? 1;
  pat.setTransform(new DOMMatrix([s, 0, 0, s, size.w / 2 - (size.w / 2) * s + (cam?.dx ?? 0), size.h / 2 - (size.h / 2) * s + (cam?.dy ?? 0)]));
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.fillStyle = pat;
  ctx.fillRect(0, 0, size.w, size.h);
  // soft studio radial lift so the board reads as lit obsidian rather than flat black
  const g = ctx.createRadialGradient(size.w * 0.5, size.h * 0.36, 0, size.w * 0.5, size.h * 0.5, Math.hypot(size.w, size.h) * 0.62);
  g.addColorStop(0, 'rgba(72, 86, 118, 0.22)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0.18)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size.w, size.h);
  ctx.restore();
}

export function paintStroke(ctx, points, o, tokens) {
  const width = o.width ?? 4;
  const pts = partial(resample(points, Math.max(8, width * 3)), o.progress ?? 1);
  if (pts.length < 2) return;
  ctx.save();
  ctx.globalAlpha *= (o.tone ?? 1) * (o.haze?.alpha ?? 1);
  ctx.strokeStyle = tint(tokens, o.color, tokens.ink);
  ctx.lineWidth = width;
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'miter';
  if (o.dash) ctx.setLineDash(o.dash);
  trace(ctx, pts);
  ctx.stroke();
  ctx.restore();
}

export function paintMark(ctx, kind, o, tokens, fontFamily) {
  const p = clamp01(o.p ?? 1);
  const { x = 0, y = 0 } = o;
  const base = { haze: o.haze, tone: o.tone ?? 1, width: o.width ?? 4 };
  if (kind === 'circle') {
    const r = o.r ?? 56;
    return paintStroke(ctx, ring(x, y, r, o.ry ?? r, { turns: 1 }), { ...base, color: tint(tokens, o.color, tokens.accent), progress: p }, tokens);
  }
  if (kind === 'underline') {
    return paintStroke(ctx, [[x, y], [o.x2 ?? x + 220, o.y2 ?? y]], { ...base, width: base.width * 1.5, color: tint(tokens, o.color, tokens.accent), progress: p }, tokens);
  }
  if (kind === 'dot') {
    if (p <= 0) return;
    ctx.save();
    ctx.globalAlpha *= (o.tone ?? 1) * (o.haze?.alpha ?? 1);
    ctx.fillStyle = tint(tokens, o.color, tokens.accent);
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0.5, (o.r ?? 12) * Math.min(1, p * 1.4)), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  if (kind === 'arrow') {
    const x2 = o.x2 ?? x + 180;
    const y2 = o.y2 ?? y;
    const color = tint(tokens, o.color, tokens.ink);
    paintStroke(ctx, [[x, y], [x2, y2]], { ...base, color, progress: p }, tokens);
    if (p > 0.7) {
      const ang = Math.atan2(y2 - y, x2 - x);
      const head = o.head ?? base.width * 4;
      ctx.save();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - Math.cos(ang - 0.4) * head, y2 - Math.sin(ang - 0.4) * head);
      ctx.lineTo(x2 - Math.cos(ang + 0.4) * head, y2 - Math.sin(ang + 0.4) * head);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    return;
  }
  if (kind === 'seal') {
    if (p <= 0) return;
    const size = o.size ?? 54;
    const word = String(o.text ?? '').toUpperCase().slice(0, 14);
    ctx.save();
    ctx.globalAlpha *= p;
    ctx.font = `700 ${size * 0.56}px "${fontFamily}", sans-serif`;
    const tw = Math.max(size * 1.8, ctx.measureText(word).width + size * 0.9);
    const th = size * 1.05;
    ctx.fillStyle = tint(tokens, o.color, tokens.accent);
    ctx.fillRect(x - tw / 2, y - th / 2, tw, th);
    ctx.fillStyle = tokens.black ?? '#090a0d';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(word, x, y + size * 0.03);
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
  if (tr.kind === 'snap-wipe') {
    // a bold accent block sweeps left-to-right revealing the next card
    const x = w * e;
    const band = Math.max(12, w * 0.06 * Math.sin(Math.PI * clamp01(p)));
    ctx.drawImage(a, 0, 0);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, x, h);
    ctx.clip();
    ctx.drawImage(b, 0, 0);
    ctx.restore();
    if (band > 1) {
      ctx.fillStyle = tokens.accent;
      ctx.fillRect(x - band / 2, 0, band, h);
    }
    return;
  }
  if (tr.kind === 'band-split') {
    // horizontal doors part cleanly from centre
    const gap = (h / 2) * e;
    ctx.drawImage(b, 0, 0);
    ctx.drawImage(a, 0, 0, a.width, a.height / 2, 0, -gap, w, h / 2);
    ctx.drawImage(a, 0, a.height / 2, a.width, a.height / 2, 0, h / 2 + gap, w, h / 2);
    if (e > 0.01 && e < 0.99) {
      ctx.fillStyle = tokens.accent;
      const bar = Math.max(4, h * 0.008);
      ctx.fillRect(0, h / 2 - gap - bar, w, bar);
      ctx.fillRect(0, h / 2 + gap, w, bar);
    }
    return;
  }
  composeShared(ctx, a, b, tr, size, tokens);
}
