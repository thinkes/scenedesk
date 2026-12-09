// Data chronicle dark fintech terminal stage, crisp technical grid, directional data-wipe transition,
// and subtle studio vignette.
import { partial, resample, ring, trace } from '../../../engine/runtime/lines.js';
import { composeShared, easeInOut } from '../../../engine/runtime/sheet.js';

const clamp01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);
export const tint = (tokens, c, fallback) => (c === undefined ? fallback : tokens[c] ?? c);

export function makeStage({ tokens }) {
  return {
    base: tokens.paper ?? '#050a14',
    grid: tokens.grid ?? '#17253d',
  };
}

export function drawStage(ctx, stage, size) {
  const { w, h } = size;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;

  // Deep obsidian-navy financial terminal backdrop
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#040812');
  bg.addColorStop(0.5, stage.base);
  bg.addColorStop(1, '#081122');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle ambient data-terminal illumination (top-left azure + bottom-right warm gold)
  const g1 = ctx.createRadialGradient(w * 0.14, h * 0.16, 0, w * 0.14, h * 0.16, w * 0.45);
  g1.addColorStop(0, 'rgba(56, 189, 248, 0.08)');
  g1.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, w, h);

  const g2 = ctx.createRadialGradient(w * 0.86, h * 0.84, 0, w * 0.86, h * 0.84, w * 0.42);
  g2.addColorStop(0, 'rgba(245, 158, 11, 0.065)');
  g2.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, w, h);

  // Fine subtle terminal dot matrix
  ctx.fillStyle = 'rgba(148, 163, 184, 0.08)';
  const step = 48;
  for (let x = step; x < w; x += step) {
    for (let y = step; y < h; y += step) {
      ctx.fillRect(x, y, 1.5, 1.5);
    }
  }
  ctx.restore();
}

export function paintStroke(ctx, points, o, tokens) {
  const width = o.width ?? 2.5;
  const pts = partial(resample(points, Math.max(8, width * 4)), o.progress ?? 1);
  if (pts.length < 2) return;
  ctx.save();
  ctx.globalAlpha *= (o.tone ?? 0.95) * (o.haze?.alpha ?? 1);
  ctx.strokeStyle = tint(tokens, o.color, tokens.accent);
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
  const base = { haze: o.haze, tone: o.tone ?? 0.95, width: o.width ?? 2.5 };
  if (kind === 'circle') {
    const r = o.r ?? 44;
    return paintStroke(ctx, ring(x, y, r, o.ry ?? r, { turns: 1 }), { ...base, color: tint(tokens, o.color, tokens.accent), progress: p }, tokens);
  }
  if (kind === 'underline') {
    return paintStroke(ctx, [[x, y], [o.x2 ?? x + 180, o.y2 ?? y]], { ...base, color: tint(tokens, o.color, tokens.gold), progress: p }, tokens);
  }
  if (kind === 'dot') {
    if (p <= 0) return;
    ctx.save();
    ctx.globalAlpha *= (o.tone ?? 0.95) * (o.haze?.alpha ?? 1);
    ctx.fillStyle = tint(tokens, o.color, tokens.accent);
    ctx.beginPath();
    ctx.arc(x, y, Math.max(1, (o.r ?? 6) * p), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  if (kind === 'arrow') {
    const x2 = o.x2 ?? x + 140;
    const y2 = o.y2 ?? y;
    const color = tint(tokens, o.color, tokens.ink);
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
    const size = o.size ?? 32;
    const word = String(o.text ?? '').toUpperCase().slice(0, 14);
    ctx.save();
    ctx.globalAlpha *= p * 0.95;
    ctx.font = `600 ${size * 0.52}px "${fontFamily}", sans-serif`;
    ctx.fillStyle = tint(tokens, o.color, tokens.gold);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(word, x, y);
    ctx.restore();
  }
}

export function transitionState(tr, p) {
  return { kind: tr.kind, p: clamp01(p), e: easeInOut(clamp01(p)) };
}

/** Directional glass data-wipe transition with subtle luminous cyan leading edge. */
export function composeTransition(ctx, a, b, tr, size, tokens) {
  const { w, h } = size;
  const { e, p } = tr;
  ctx.setTransform(1, 0, 0, 1, 0, 0);

  if (tr.kind === 'data-wipe') {
    const splitX = w * e;
    // Outgoing gently slides slightly left & recedes
    ctx.save();
    ctx.globalAlpha = 1 - e * 0.35;
    ctx.drawImage(a, -w * 0.04 * e, 0);
    ctx.restore();

    // Incoming clips cleanly behind the sweeping frontier
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, splitX, h);
    ctx.clip();
    ctx.globalAlpha = 1;
    ctx.drawImage(b, w * 0.03 * (1 - e), 0);
    ctx.restore();

    // Luminous azure data-beam edge
    const edgeA = Math.sin(Math.PI * p);
    if (edgeA > 0.01) {
      const g = ctx.createLinearGradient(splitX - 64, 0, splitX + 12, 0);
      g.addColorStop(0, 'rgba(56, 189, 248, 0)');
      g.addColorStop(0.85, `rgba(56, 189, 248, ${(edgeA * 0.35).toFixed(3)})`);
      g.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(splitX - 64, 0, 76, h);

      ctx.strokeStyle = `rgba(224, 242, 254, ${(edgeA * 0.85).toFixed(3)})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(splitX, 0);
      ctx.lineTo(splitX, h);
      ctx.stroke();
    }
    return;
  }

  composeShared(ctx, a, b, tr, size, tokens);
}

/** Crisp studio vignette keeping financial typography razor-sharp (zero grain). */
export function gradeFrame(ctx, { size }) {
  const { w, h } = size;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const r = Math.hypot(w, h) * 0.6;
  const g = ctx.createRadialGradient(w / 2, h / 2, r * 0.6, w / 2, h / 2, r);
  g.addColorStop(0, 'rgba(2, 6, 14, 0)');
  g.addColorStop(1, 'rgba(2, 6, 14, 0.34)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}
