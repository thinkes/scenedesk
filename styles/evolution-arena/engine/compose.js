// Evolution arena dark-aurora studio stage, crisp hairline marks, radial motion-blur portal-zoom transition,
// and subtle studio vignette (zero film grain so vector benchmarks and crisp typography stay razor-sharp).
import { partial, resample, ring, trace } from '../../../engine/runtime/lines.js';
import { composeShared, easeInOut } from '../../../engine/runtime/sheet.js';

const clamp01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);
export const tint = (tokens, c, fallback) => (c === undefined ? fallback : tokens[c] ?? c);

export function makeStage({ tokens }) {
  return {
    base: tokens.paper ?? '#060913',
    grid: tokens.grid ?? '#1a243b',
    teal: tokens.teal ?? '#2dd4bf',
    sky: tokens.sky ?? '#60a5fa',
  };
}

export function drawStage(ctx, stage, size) {
  const { w, h } = size;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;

  // Deep obsidian-midnight gradient
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#050811');
  bg.addColorStop(0.55, stage.base);
  bg.addColorStop(1, '#080e1d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle twin aurora ambient glow (low intensity so viewports & typography pop)
  const g1 = ctx.createRadialGradient(w * 0.18, h * 0.24, 0, w * 0.18, h * 0.24, w * 0.46);
  g1.addColorStop(0, 'rgba(45, 212, 191, 0.085)');
  g1.addColorStop(1, 'rgba(45, 212, 191, 0)');
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, w, h);

  const g2 = ctx.createRadialGradient(w * 0.84, h * 0.72, 0, w * 0.84, h * 0.72, w * 0.44);
  g2.addColorStop(0, 'rgba(96, 165, 250, 0.085)');
  g2.addColorStop(1, 'rgba(96, 165, 250, 0)');
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, w, h);

  // Ultra-faint technical blueprint grid
  ctx.strokeStyle = stage.grid;
  ctx.globalAlpha = 0.22;
  ctx.lineWidth = 1;
  const step = Math.round(Math.min(w, h) / 18);
  ctx.beginPath();
  for (let x = step; x < w; x += step) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, h);
  }
  for (let y = step; y < h; y += step) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(w, y + 0.5);
  }
  ctx.stroke();
  ctx.restore();
}

export function paintStroke(ctx, points, o, tokens) {
  const width = o.width ?? 2.5;
  const pts = partial(resample(points, Math.max(8, width * 4)), o.progress ?? 1);
  if (pts.length < 2) return;
  ctx.save();
  ctx.globalAlpha *= (o.tone ?? 0.95) * (o.haze?.alpha ?? 1);
  ctx.strokeStyle = tint(tokens, o.color, tokens.teal);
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
    return paintStroke(ctx, ring(x, y, r, o.ry ?? r, { turns: 1 }), { ...base, color: tint(tokens, o.color, tokens.teal), progress: p }, tokens);
  }
  if (kind === 'underline') {
    return paintStroke(ctx, [[x, y], [o.x2 ?? x + 180, o.y2 ?? y]], { ...base, color: tint(tokens, o.color, tokens.teal), progress: p }, tokens);
  }
  if (kind === 'dot') {
    if (p <= 0) return;
    ctx.save();
    ctx.globalAlpha *= (o.tone ?? 0.95) * (o.haze?.alpha ?? 1);
    ctx.fillStyle = tint(tokens, o.color, tokens.teal);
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
    ctx.font = `600 ${size * 0.52}px "${fontFamily}", monospace`;
    ctx.fillStyle = tint(tokens, o.color, tokens.teal);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(word, x, y);
    ctx.restore();
  }
}

export function transitionState(tr, p) {
  return { kind: tr.kind, p: clamp01(p), e: easeInOut(clamp01(p)) };
}

/**
 * Portal-zoom transition: exponential camera dive aimed at the right-hand 3D blueprint window
 * (0.72 w, 0.50 h) with multi-tap directional radial motion blur, emerging smoothly into the multi-lane arena.
 */
export function composeTransition(ctx, a, b, tr, size, tokens) {
  const { w, h } = size;
  const { p } = tr;
  ctx.setTransform(1, 0, 0, 1, 0, 0);

  if (tr.kind === 'portal-zoom') {
    const ox = w * 0.72;
    const oy = h * 0.5;
    // Accelerating exponential dive on outgoing cold-open
    const dive = p * p * p;
    const outScale = 1 + dive * 3.8;
    const outAlpha = clamp01(1 - Math.max(0, (p - 0.32) / 0.58));

    // Layer 1: incoming arena rising out of soft optical depth blur (0.88 -> 1.00)
    const inP = clamp01((p - 0.16) / 0.84);
    const inEase = 1 - (1 - inP) ** 3;
    const inScale = 0.88 + 0.12 * inEase;
    const inBlur = (1 - inEase) * 14;

    ctx.save();
    ctx.globalAlpha = inEase;
    if (inBlur > 0.4) ctx.filter = `blur(${inBlur.toFixed(1)}px)`;
    ctx.translate(w / 2, h / 2);
    ctx.scale(inScale, inScale);
    ctx.translate(-w / 2, -h / 2);
    ctx.drawImage(b, 0, 0);
    ctx.restore();

    // Layer 2: outgoing cold-open diving exponentially past camera with smooth optical motion blur
    if (outAlpha > 0.005) {
      const blurEnergy = Math.sin(Math.PI * clamp01(p * 1.15));
      const outBlur = blurEnergy * 24;
      ctx.save();
      ctx.globalAlpha = outAlpha;
      if (outBlur > 0.4) ctx.filter = `blur(${outBlur.toFixed(1)}px)`;
      ctx.translate(ox, oy);
      ctx.scale(outScale, outScale);
      ctx.translate(-ox, -oy);
      ctx.drawImage(a, 0, 0);
      ctx.restore();
    }

    // Subtle cool cyan optical lens flash peaking right at the portal threshold
    const flare = Math.sin(Math.PI * p) ** 2;
    if (flare > 0.02) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const g = ctx.createRadialGradient(ox, oy, 0, ox, oy, Math.hypot(w, h) * 0.46);
      g.addColorStop(0, `rgba(120, 226, 255, ${(flare * 0.22).toFixed(3)})`);
      g.addColorStop(0.5, `rgba(45, 212, 191, ${(flare * 0.09).toFixed(3)})`);
      g.addColorStop(1, 'rgba(45, 212, 191, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
    return;
  }

  composeShared(ctx, a, b, tr, size, tokens);
}

/** Subtle studio radial vignette (zero grain so vector graphics and typography stay razor sharp). */
export function gradeFrame(ctx, { size }) {
  const { w, h } = size;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const r = Math.hypot(w, h) * 0.58;
  const g = ctx.createRadialGradient(w / 2, h / 2, r * 0.58, w / 2, h / 2, r);
  g.addColorStop(0, 'rgba(2, 4, 10, 0)');
  g.addColorStop(1, 'rgba(2, 4, 10, 0.36)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}
