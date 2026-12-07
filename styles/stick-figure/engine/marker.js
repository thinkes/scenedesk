// The marker: how the stick-figure style draws a line. A felt-tip pen on white paper: even width, round ends, a
// hand's small wobble that is the same on every frame (keyed to the stroke, never random), and a line that is
// drawn on as `progress` goes from 0 to 1. Also the marks (circle, underline, arrow, cross, bracket, dot, seal).
import { rng } from '../../../engine/runtime/random.js';

const clamp01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);
const easeOutBack = (x) => 1 + 2.70158 * (x - 1) ** 3 + 1.70158 * (x - 1) ** 2;

/** A polyline cut to the share `progress` of its length. */
export function partial(points, progress) {
  if (progress >= 1) return points;
  if (progress <= 0) return [points[0]];
  const lengths = [0];
  for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  const target = lengths.at(-1) * progress;
  const out = [points[0]];
  for (let i = 1; i < points.length; i++) {
    if (lengths[i] <= target) out.push(points[i]);
    else {
      const k = (target - lengths[i - 1]) / Math.max(1e-9, lengths[i] - lengths[i - 1]);
      if (k <= 0) break;
      out.push([points[i - 1][0] + (points[i][0] - points[i - 1][0]) * k, points[i - 1][1] + (points[i][1] - points[i - 1][1]) * k]);
      break;
    }
  }
  return out;
}

/** The polyline with a point at least every `step` units, so a long straight line can wobble. */
export function resample(points, step) {
  const out = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / step));
    for (let k = 1; k <= n; k++) out.push([x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n]);
  }
  return out;
}

/** The hand's wobble: a slow sideways drift along the line, fixed by the key. Round shapes are left alone. */
function wobble(points, key, amount) {
  if (amount <= 0 || points.length < 2) return points;
  const r = rng('marker', key);
  const p1 = r.next() * 6.28;
  const p2 = r.next() * 6.28;
  return points.map(([x, y], i) => {
    const ends = i === 0 || i === points.length - 1 ? 0.4 : 1;
    return [x + amount * ends * Math.sin(i * 0.9 + p1), y + amount * ends * Math.sin(i * 1.3 + p2)];
  });
}

/** Draw a smooth line through points (quadratic curves through the midpoints). */
function trace(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  if (pts.length === 2) ctx.lineTo(pts[1][0], pts[1][1]);
  else {
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i][0] + pts[i + 1][0]) / 2;
      const my = (pts[i][1] + pts[i + 1][1]) / 2;
      ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
    }
    ctx.lineTo(pts.at(-1)[0], pts.at(-1)[1]);
  }
}

/**
 * One marker line. o: { width, tone, color, progress, key, haze, dash, wobble }.
 */
export function paintStroke(ctx, points, o, tokens) {
  const width = o.width ?? 7;
  const whole = resample(points, Math.max(14, width * 4));
  const pts = partial(wobble(whole, o.key ?? 'stroke', o.wobble ?? width * 0.12), o.progress ?? 1);
  if (pts.length < 2) {
    // a line only just begun is a dot of the pen
    if ((o.progress ?? 1) > 0 && pts.length === 1) {
      ctx.save();
      ctx.globalAlpha *= (o.tone ?? 1) * (o.haze?.alpha ?? 1);
      ctx.fillStyle = o.color ?? tokens.ink;
      ctx.beginPath();
      ctx.arc(pts[0][0], pts[0][1], width / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    return;
  }
  ctx.save();
  ctx.globalAlpha *= (o.tone ?? 1) * (o.haze?.alpha ?? 1);
  ctx.strokeStyle = o.color ?? tokens.ink;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (o.dash) ctx.setLineDash(o.dash);
  trace(ctx, pts);
  ctx.stroke();
  ctx.restore();
}

/** A circle as a polyline, `turns` of a full turn from `start` (radians). */
export function ring(x, y, rx, ry, { start = -Math.PI / 2, turns = 1, n = 36 } = {}) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = start + (i / n) * Math.PI * 2 * turns;
    pts.push([x + Math.cos(a) * rx, y + Math.sin(a) * ry]);
  }
  return pts;
}

/**
 * The marks: circle | underline | arrow | cross | bracket | dot | seal. Accent unless a colour is given.
 */
export function paintMark(ctx, kind, o, tokens, fontFamily) {
  const p = clamp01(o.p ?? 1);
  const color = o.color ?? tokens.accent;
  const base = { key: o.key, haze: o.haze, color, tone: o.tone ?? 1 };
  const { x = 0, y = 0 } = o;
  if (kind === 'circle') {
    const rx = o.r ?? 60;
    const ry = o.ry ?? rx * 0.82;
    const r = rng('circle', o.key);
    // drawn the way a hand does it: starts a little off the top and overshoots where it began
    const pts = ring(x, y, rx, ry, { start: -2 + (r.next() - 0.5) * 0.5, turns: 1.08 }).map(([px, py], i) => [px + Math.sin(i * 0.7) * rx * 0.02, py]);
    return paintStroke(ctx, pts, { ...base, width: o.width ?? Math.max(5, rx * 0.08), progress: p, wobble: 0 }, tokens);
  }
  if (kind === 'underline' || kind === 'arrow') {
    const x2 = o.x2 ?? x + 200;
    const y2 = o.y2 ?? y;
    const bow = o.bow ?? (kind === 'arrow' ? 0.14 : 0.025);
    const mx = (x + x2) / 2 - (y2 - y) * bow;
    const my = (y + y2) / 2 + (x2 - x) * bow;
    const width = o.width ?? 7;
    const shaft = kind === 'arrow' ? Math.min(1, p / 0.8) : p;
    const curve = [];
    for (let i = 0; i <= 14; i++) {
      const u = i / 14;
      curve.push([(1 - u) ** 2 * x + 2 * (1 - u) * u * mx + u * u * x2, (1 - u) ** 2 * y + 2 * (1 - u) * u * my + u * u * y2]);
    }
    paintStroke(ctx, curve, { ...base, width, progress: shaft, wobble: 0 }, tokens);
    if (kind === 'arrow' && p > 0.8) {
      const k = (p - 0.8) / 0.2;
      const ang = Math.atan2(y2 - my, x2 - mx);
      const head = o.head ?? width * 4;
      for (const side of [-1, 1]) {
        const a = ang + Math.PI + side * 0.5;
        paintStroke(ctx, [[x2, y2], [x2 + Math.cos(a) * head, y2 + Math.sin(a) * head]], { ...base, key: `${o.key}:head${side}`, width, progress: k, wobble: 0 }, tokens);
      }
    }
    return;
  }
  if (kind === 'cross') {
    const s = o.size ?? 40;
    paintStroke(ctx, [[x - s, y - s], [x + s, y + s]], { ...base, key: `${o.key}:a`, width: o.width ?? 9, progress: Math.min(1, p * 2), wobble: 0 }, tokens);
    paintStroke(ctx, [[x + s, y - s], [x - s, y + s]], { ...base, key: `${o.key}:b`, width: o.width ?? 9, progress: Math.max(0, p * 2 - 1), wobble: 0 }, tokens);
    return;
  }
  if (kind === 'bracket') {
    const h = o.h ?? 160;
    const d = o.depth ?? 22;
    paintStroke(ctx, [[x + d, y - h / 2], [x, y - h / 2 + d], [x, y + h / 2 - d], [x + d, y + h / 2]], { ...base, width: o.width ?? 7, progress: p, wobble: 0 }, tokens);
    return;
  }
  if (kind === 'dot') {
    if (p <= 0) return;
    const R = (o.r ?? 12) * Math.min(1.15, easeOutBack(Math.min(1, p * 1.4)));
    ctx.save();
    ctx.globalAlpha *= (o.tone ?? 1) * (o.haze?.alpha ?? 1);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0.1, R), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  if (kind === 'seal') {
    // a rounded accent badge, tilted a little, popped on once; its words are the paper's colour
    const size = o.size ?? 60;
    const k = easeOutBack(clamp01(p * 1.6));
    if (p <= 0) return;
    ctx.save();
    ctx.globalAlpha *= clamp01(p * 3) * (o.haze?.alpha ?? 1);
    ctx.translate(x, y);
    ctx.rotate(-0.07);
    ctx.scale(Math.max(0.01, k), Math.max(0.01, k));
    const chars = [...String(o.text ?? '')].slice(0, 4);
    const cols = chars.length > 2 ? 2 : chars.length || 1;
    const rows = Math.ceil((chars.length || 1) / cols);
    const w = size * (cols === 1 ? 1.1 : 1.9);
    const h = size * (rows === 1 ? 1.1 : 1.9);
    const rad = size * 0.22;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, rad);
    ctx.fill();
    ctx.fillStyle = tokens.paper;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${size * 0.8}px "${fontFamily}", sans-serif`;
    chars.forEach((c, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      ctx.fillText(c, (col - (cols - 1) / 2) * size * 0.9, (row - (rows - 1) / 2) * size * 0.9);
    });
    ctx.restore();
  }
}
