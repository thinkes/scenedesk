// The pencils of the coloured-pencil style: a graphite line for every outline, and coloured pencils laid in
// hatching, a patch at a time, as the narration names what is coloured. A line's pressure swells a little along it;
// a hatch is parallel strokes at one angle, then a lighter pass across them. Everything is keyed (rng), never
// random, and the paper's tooth (paper.js) gives it its grain afterwards.
import { rng } from '../../../engine/runtime/random.js';
import { curve, partial, resample, ring, trace, wobble } from '../../../engine/runtime/lines.js';

const clamp01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);
const easeOutBack = (x) => 1 + 2.70158 * (x - 1) ** 3 + 1.70158 * (x - 1) ** 2;

/** A colour from a token name or a colour string. */
export const tint = (tokens, c, fallback) => (c === undefined ? fallback : tokens[c] ?? c);

/**
 * One pencil line. o: { width, tone, color, progress, key, haze, dash, wobble }. Graphite unless a colour is given;
 * two passes a hair apart give a pencil's soft edge.
 */
export function paintStroke(ctx, points, o, tokens) {
  const width = o.width ?? 3;
  const whole = resample(points, Math.max(10, width * 4));
  const pts = partial(wobble(whole, o.key ?? 'stroke', o.wobble ?? width * 0.3, 'pencil'), o.progress ?? 1);
  if (pts.length < 2) return;
  ctx.save();
  ctx.globalAlpha *= (o.tone ?? 1) * (o.haze?.alpha ?? 1);
  ctx.strokeStyle = tint(tokens, o.color, tokens.ink);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (o.dash) ctx.setLineDash(o.dash);
  ctx.globalAlpha *= 0.55;
  ctx.lineWidth = width * 1.35;
  trace(ctx, pts);
  ctx.stroke();
  ctx.globalAlpha /= 0.55;
  ctx.globalAlpha *= 0.85;
  ctx.lineWidth = width * 0.75;
  ctx.translate(width * 0.12, -width * 0.08);
  trace(ctx, pts);
  ctx.stroke();
  ctx.restore();
}

/** Trace a shape onto the context's path: a polygon (points), an ellipse ({ x, y, rx, ry }) or a box ({ x, y, w, h }). */
export function shapePath(ctx, shape) {
  ctx.beginPath();
  if (Array.isArray(shape)) {
    ctx.moveTo(shape[0][0], shape[0][1]);
    for (const [x, y] of shape.slice(1)) ctx.lineTo(x, y);
    ctx.closePath();
  } else if (shape.rx !== undefined) ctx.ellipse(shape.x, shape.y, shape.rx, shape.ry ?? shape.rx, shape.rotate ?? 0, 0, Math.PI * 2);
  else ctx.rect(shape.x, shape.y, shape.w, shape.h);
}

/** A shape's bounding box. */
export function bounds(shape) {
  if (Array.isArray(shape)) {
    const xs = shape.map((p) => p[0]);
    const ys = shape.map((p) => p[1]);
    return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
  }
  if (shape.rx !== undefined) return { x: shape.x - shape.rx, y: shape.y - (shape.ry ?? shape.rx), w: shape.rx * 2, h: (shape.ry ?? shape.rx) * 2 };
  return { x: shape.x, y: shape.y, w: shape.w, h: shape.h };
}

/**
 * Hatching inside a shape: strokes at `angle` (degrees), `gap` apart, laid across the shape as `p` goes from 0 to
 * 1, then a lighter pass across them. o: { color, angle, gap, p, alpha, cross, key }.
 */
export function hatch(ctx, shape, o, tokens) {
  const p = clamp01(o.p ?? 1);
  if (p <= 0) return;
  const b = bounds(shape);
  const gap = Math.max(1.5, o.gap ?? 5);
  const color = tint(tokens, o.color, tokens.accent);
  ctx.save();
  shapePath(ctx, shape);
  ctx.clip();
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  const pass = (angleDeg, alpha, share, seed) => {
    const a = (angleDeg * Math.PI) / 180;
    const ux = Math.cos(a);
    const uy = Math.sin(a);
    // lines run along (ux, uy); they are spaced along the normal (−uy, ux) across the shape's box
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    const reach = Math.hypot(b.w, b.h) / 2 + gap;
    const n = Math.ceil((2 * reach) / gap);
    const shown = n * share;
    ctx.lineWidth = gap * 1.25;
    for (let i = 0; i < Math.ceil(shown); i++) {
      const k = Math.min(1, shown - i);
      const off = -reach + i * gap + (rng(seed, o.key ?? 'hatch', i).next() - 0.5) * gap * 0.5;
      const tilt = (rng(seed, o.key ?? 'hatch', i, 't').next() - 0.5) * 0.08;
      const ox = cx - uy * off;
      const oy = cy + ux * off;
      const vx = Math.cos(a + tilt);
      const vy = Math.sin(a + tilt);
      ctx.globalAlpha = alpha * (0.75 + 0.25 * rng(seed, o.key ?? 'hatch', i, 'a').next());
      ctx.beginPath();
      ctx.moveTo(ox - vx * reach, oy - vy * reach);
      ctx.lineTo(ox - vx * reach + vx * 2 * reach * k, oy - vy * reach + vy * 2 * reach * k);
      ctx.stroke();
    }
  };
  const alpha = (o.alpha ?? 0.6) * (o.haze?.alpha ?? 1) * (o.tone ?? 1);
  pass(o.angle ?? 35, alpha, Math.min(1, p / 0.75), 'hatch-a');
  if (o.cross !== false && p > 0.75) pass((o.angle ?? 35) + 70, alpha * 0.45, (p - 0.75) / 0.25, 'hatch-b');
  ctx.restore();
}

/**
 * The marks: circle | underline | arrow | cross | bracket | dot | seal. A circle, a cross and a seal in the accent
 * pencil; the rest in graphite unless a colour is given.
 */
export function paintMark(ctx, kind, o, tokens, fontFamily) {
  const p = clamp01(o.p ?? 1);
  const base = { key: o.key, haze: o.haze, tone: o.tone ?? 1, width: o.width ?? 4 };
  const { x = 0, y = 0 } = o;
  if (kind === 'circle') {
    const rx = o.r ?? 60;
    const ry = o.ry ?? rx * 0.82;
    const r = rng('pencil-loop', o.key);
    const pts = ring(x, y, rx, ry, { start: -2.2 + (r.next() - 0.5) * 0.6, turns: 1.1 });
    return paintStroke(ctx, pts, { ...base, color: tint(tokens, o.color, tokens.accent), progress: p, wobble: 0 }, tokens);
  }
  if (kind === 'underline') {
    const x2 = o.x2 ?? x + 200;
    const y2 = o.y2 ?? y;
    return paintStroke(ctx, curve([x, y], [(x + x2) / 2, (y + y2) / 2 + 5], [x2, y2], 12), { ...base, color: tint(tokens, o.color, tokens.accent), progress: p }, tokens);
  }
  if (kind === 'arrow') {
    const x2 = o.x2 ?? x + 200;
    const y2 = o.y2 ?? y;
    const bow = o.bow ?? 0.16;
    const mx = (x + x2) / 2 - (y2 - y) * bow;
    const my = (y + y2) / 2 + (x2 - x) * bow;
    const color = tint(tokens, o.color, tokens.ink);
    paintStroke(ctx, curve([x, y], [mx, my], [x2, y2], 16), { ...base, color, progress: Math.min(1, p / 0.8), wobble: 0 }, tokens);
    if (p > 0.8) {
      const ang = Math.atan2(y2 - my, x2 - mx);
      const head = o.head ?? base.width * 4;
      const k = (p - 0.8) / 0.2;
      ctx.save();
      ctx.globalAlpha *= (o.haze?.alpha ?? 1) * k;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 + Math.cos(ang + Math.PI - 0.4) * head, y2 + Math.sin(ang + Math.PI - 0.4) * head);
      ctx.lineTo(x2 + Math.cos(ang + Math.PI + 0.4) * head, y2 + Math.sin(ang + Math.PI + 0.4) * head);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    return;
  }
  if (kind === 'cross') {
    const s = o.size ?? 36;
    const color = tint(tokens, o.color, tokens.accent);
    paintStroke(ctx, [[x - s, y - s], [x + s, y + s]], { ...base, key: `${o.key}:a`, color, progress: Math.min(1, p * 2), wobble: 0 }, tokens);
    paintStroke(ctx, [[x + s, y - s], [x - s, y + s]], { ...base, key: `${o.key}:b`, color, progress: Math.max(0, p * 2 - 1), wobble: 0 }, tokens);
    return;
  }
  if (kind === 'bracket') {
    const h = o.h ?? 160;
    const d = o.depth ?? 18;
    return paintStroke(ctx, [[x + d, y - h / 2], [x, y - h / 2 + d], [x, y + h / 2 - d], [x + d, y + h / 2]], { ...base, color: tint(tokens, o.color, tokens.ink), progress: p, wobble: 0 }, tokens);
  }
  if (kind === 'dot') {
    if (p <= 0) return;
    ctx.save();
    ctx.globalAlpha *= (o.tone ?? 1) * (o.haze?.alpha ?? 1) * 0.9;
    ctx.fillStyle = tint(tokens, o.color, tokens.ink);
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0.1, (o.r ?? 10) * Math.min(1, p * 1.5)), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  if (kind === 'seal') {
    // a round label coloured in, its word in the paper's colour
    if (p <= 0) return;
    const size = o.size ?? 60;
    const k = easeOutBack(clamp01(p * 1.6));
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(Math.max(0.01, k), Math.max(0.01, k));
    ctx.globalAlpha *= clamp01(p * 3) * (o.haze?.alpha ?? 1);
    hatch(ctx, { x: 0, y: 0, rx: size, ry: size }, { color: o.color ?? 'accent', gap: size * 0.09, p: 1, alpha: 0.9, key: `${o.key}:fill` }, tokens);
    ctx.fillStyle = tokens.paper;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const word = String(o.text ?? '').slice(0, 8);
    ctx.font = `${Math.min(size * 0.7, (size * 2.4) / Math.max(1, [...word].length))}px "${fontFamily}", sans-serif`;
    ctx.fillText(word, 0, 0);
    ctx.restore();
  }
}
