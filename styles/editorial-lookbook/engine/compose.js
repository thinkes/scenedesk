// Editorial lookbook paper, fine strokes/marks, and magazine spread transitions.
import { partial, resample, ring, trace } from '../../../engine/runtime/lines.js';
import { composeShared, easeInOut } from '../../../engine/runtime/sheet.js';

const clamp01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);
export const tint = (tokens, c, fallback) => (c === undefined ? fallback : tokens[c] ?? c);

export function paintStroke(ctx, points, o, tokens) {
  const width = o.width ?? 1.8;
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
  const base = { haze: o.haze, tone: o.tone ?? 1, width: o.width ?? 1.8 };
  if (kind === 'circle') return paintStroke(ctx, ring(x, y, o.r ?? 50, o.ry ?? (o.r ?? 50), { turns: 1 }), { ...base, color: tint(tokens, o.color, tokens.accent), progress: p }, tokens);
  if (kind === 'underline') return paintStroke(ctx, [[x, y], [o.x2 ?? x + 180, o.y2 ?? y]], { ...base, color: tint(tokens, o.color, tokens.accent), progress: p }, tokens);
  if (kind === 'dot') {
    if (p <= 0) return;
    ctx.save();
    ctx.globalAlpha *= (o.tone ?? 1) * (o.haze?.alpha ?? 1);
    ctx.fillStyle = tint(tokens, o.color, tokens.accent);
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0.5, (o.r ?? 8) * Math.min(1, p * 1.4)), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  if (kind === 'seal') {
    if (p <= 0) return;
    const size = o.size ?? 44;
    const word = String(o.text ?? '').toUpperCase().slice(0, 14);
    ctx.save();
    ctx.globalAlpha *= p;
    ctx.font = `500 ${size * 0.48}px "${fontFamily}", serif`;
    const tw = Math.max(size * 2.2, ctx.measureText(word).width + size * 0.9);
    const th = size * 0.9;
    ctx.strokeStyle = tint(tokens, o.color, tokens.ink);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x - tw / 2, y - th / 2, tw, th);
    ctx.fillStyle = tokens.ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(word, x, y + 1);
    ctx.restore();
  }
}

export function transitionState(tr, p) {
  return { kind: tr.kind, p, e: easeInOut(p) };
}

export function composeTransition(ctx, a, b, tr, size, tokens) {
  const { w, h } = size;
  const { e } = tr;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  if (tr.kind === 'spread-wipe') {
    const x = w * e;
    ctx.drawImage(a, 0, 0);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, x, h);
    ctx.clip();
    ctx.drawImage(b, 0, 0);
    ctx.restore();
    ctx.strokeStyle = tokens.rule;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
    return;
  }
  if (tr.kind === 'film-dissolve') {
    ctx.drawImage(a, 0, 0);
    ctx.globalAlpha = e;
    ctx.drawImage(b, 0, 0);
    ctx.globalAlpha = 1;
    return;
  }
  composeShared(ctx, a, b, tr, size, tokens);
}
