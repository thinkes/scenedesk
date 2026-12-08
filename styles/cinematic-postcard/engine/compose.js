// Cinematic postcard darkroom stage, hairline marks, optical transitions (light-bloom, horizon-dissolve),
// and subtle unified 35mm optical film finish.
import { applyGrade } from '../../../engine/runtime/grade.js';
import { partial, resample, ring, trace } from '../../../engine/runtime/lines.js';
import { composeShared, easeInOut } from '../../../engine/runtime/sheet.js';

const clamp01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);
export const tint = (tokens, c, fallback) => (c === undefined ? fallback : tokens[c] ?? c);

export function makeStage({ tokens }) {
  return { base: tokens.paper ?? '#14181e' };
}

export function drawStage(ctx, stage, size) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.fillStyle = stage.base;
  ctx.fillRect(0, 0, size.w, size.h);
  ctx.restore();
}

export function paintStroke(ctx, points, o, tokens) {
  const width = o.width ?? 2;
  const pts = partial(resample(points, Math.max(8, width * 4)), o.progress ?? 1);
  if (pts.length < 2) return;
  ctx.save();
  ctx.globalAlpha *= (o.tone ?? 0.9) * (o.haze?.alpha ?? 1);
  ctx.strokeStyle = tint(tokens, o.color, tokens.ivory);
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (o.dash) ctx.setLineDash(o.dash);
  trace(ctx, pts);
  ctx.stroke();
  ctx.restore();
}

export function paintMark(ctx, kind, o, tokens, fontFamily) {
  const p = clamp01(o.p ?? 1);
  const { x = 0, y = 0 } = o;
  const base = { haze: o.haze, tone: o.tone ?? 0.9, width: o.width ?? 2 };
  if (kind === 'circle') {
    const r = o.r ?? 48;
    return paintStroke(ctx, ring(x, y, r, o.ry ?? r, { turns: 1 }), { ...base, color: tint(tokens, o.color, tokens.gold), progress: p }, tokens);
  }
  if (kind === 'underline') {
    return paintStroke(ctx, [[x, y], [o.x2 ?? x + 180, o.y2 ?? y]], { ...base, color: tint(tokens, o.color, tokens.gold), progress: p }, tokens);
  }
  if (kind === 'dot') {
    if (p <= 0) return;
    ctx.save();
    ctx.globalAlpha *= (o.tone ?? 0.9) * (o.haze?.alpha ?? 1);
    ctx.fillStyle = tint(tokens, o.color, tokens.gold);
    ctx.beginPath();
    ctx.arc(x, y, Math.max(1, (o.r ?? 6) * p), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  if (kind === 'arrow') {
    const x2 = o.x2 ?? x + 140;
    const y2 = o.y2 ?? y;
    const color = tint(tokens, o.color, tokens.ivory);
    paintStroke(ctx, [[x, y], [x2, y2]], { ...base, color, progress: p }, tokens);
    if (p > 0.72) {
      const ang = Math.atan2(y2 - y, x2 - x);
      const head = o.head ?? 11;
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = base.width;
      ctx.beginPath();
      ctx.moveTo(x2 - Math.cos(ang - 0.45) * head, y2 - Math.sin(ang - 0.45) * head);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x2 - Math.cos(ang + 0.45) * head, y2 - Math.sin(ang + 0.45) * head);
      ctx.stroke();
      ctx.restore();
    }
    return;
  }
  if (kind === 'seal') {
    if (p <= 0) return;
    const size = o.size ?? 36;
    const word = String(o.text ?? '').toUpperCase().slice(0, 12);
    ctx.save();
    ctx.globalAlpha *= p * 0.9;
    ctx.font = `400 ${size * 0.55}px "${fontFamily}", serif`;
    ctx.fillStyle = tint(tokens, o.color, tokens.ivory);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(word, x, y);
    ctx.restore();
  }
}

export function transitionState(tr, p) {
  return { kind: tr.kind, p: clamp01(p), e: easeInOut(clamp01(p)) };
}

export function composeTransition(ctx, a, b, tr, size, tokens) {
  const { w, h } = size;
  const { e, p } = tr;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (tr.kind === 'light-bloom') {
    // Warm optical lens-exposure bloom dissolve: outgoing lifts gently into warm film light, incoming resolves cleanly
    ctx.globalAlpha = 1;
    ctx.drawImage(a, 0, 0);
    ctx.globalAlpha = e;
    ctx.drawImage(b, 0, 0);
    const flare = Math.sin(Math.PI * p);
    if (flare > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const g = ctx.createRadialGradient(w * 0.5, h * 0.56, 0, w * 0.5, h * 0.56, Math.hypot(w, h) * 0.58);
      g.addColorStop(0, `rgba(255, 238, 206, ${(flare * 0.55).toFixed(3)})`);
      g.addColorStop(0.55, `rgba(232, 188, 128, ${(flare * 0.24).toFixed(3)})`);
      g.addColorStop(1, 'rgba(232, 188, 128, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    return;
  }
  if (tr.kind === 'horizon-dissolve') {
    ctx.globalAlpha = 1;
    ctx.drawImage(a, 0, 0);
    ctx.globalAlpha = e;
    ctx.drawImage(b, 0, 0);
    ctx.globalAlpha = 1;
    return;
  }
  composeShared(ctx, a, b, tr, size, tokens);
}

/** Subtle unified 35mm optical finish so diverse photographic plates share one cinema lens and stock. */
export function gradeFrame(ctx, { t, size, seed }) {
  applyGrade(ctx, size, {
    shadow: '#15202e',
    highlight: '#ffe8c8',
    strength: 0.06,
    vignette: 0.16,
    grain: 0.024,
  }, { t, seed });
}
