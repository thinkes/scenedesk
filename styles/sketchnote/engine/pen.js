// The pen of the sketchnote style: a black fineliner on dot-grid paper, a grey marker for shadows, a yellow
// highlighter, and one accent marker. A line has an even width, round ends and a hand's small wobble that is the
// same on every frame (keyed, never random); it is drawn on as `progress` goes from 0 to 1. Also the marks and the
// lettering: titles carry a grey marker shadow, written in with the words.
import { rng } from '../../../engine/runtime/random.js';
import { curve, partial, resample, ring, trace, wobble } from '../../../engine/runtime/lines.js';
import { clipWritten, drawTextWritten, paintLines } from '../../../engine/runtime/text.js';

const clamp01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);
const easeOutBack = (x) => 1 + 2.70158 * (x - 1) ** 3 + 1.70158 * (x - 1) ** 2;
/** The fineliner's width at the subject plane, in frame pixels of 1080p. */
export const PEN = 4.5;

function dotOfPen(ctx, [x, y], width, o, tokens) {
  ctx.save();
  ctx.globalAlpha *= (o.tone ?? 1) * (o.haze?.alpha ?? 1);
  ctx.fillStyle = o.color ?? tokens.ink;
  ctx.beginPath();
  ctx.arc(x, y, width / 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * One fineliner line. o: { width, tone, color, progress, key, haze, dash, wobble, shadow }. `shadow: true` lays a
 * broad grey marker line under it, down and to the right: the sketchnote's way of lifting a box off the page.
 */
export function paintStroke(ctx, points, o, tokens) {
  const width = o.width ?? PEN;
  const whole = resample(points, Math.max(12, width * 4));
  const pts = partial(wobble(whole, o.key ?? 'stroke', o.wobble ?? width * 0.2, 'fineliner'), o.progress ?? 1);
  if (pts.length < 2) {
    // a line only just begun is a dot of the pen
    if ((o.progress ?? 1) > 0 && pts.length === 1) dotOfPen(ctx, pts[0], width, o, tokens);
    return;
  }
  ctx.save();
  ctx.globalAlpha *= (o.tone ?? 1) * (o.haze?.alpha ?? 1);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (o.shadow) {
    const off = typeof o.shadow === 'number' ? o.shadow : width * 2.2;
    ctx.save();
    ctx.translate(off, off);
    ctx.strokeStyle = tokens.shade;
    ctx.lineWidth = width * 3.4;
    trace(ctx, pts);
    ctx.stroke();
    ctx.restore();
  }
  ctx.strokeStyle = o.color ?? tokens.ink;
  ctx.lineWidth = width;
  if (o.dash) ctx.setLineDash(o.dash);
  trace(ctx, pts);
  ctx.stroke();
  ctx.restore();
}

/** A curly brace from (x, y − h/2) to (x, y + h/2), its point toward −facing. */
export function brace(x, y, h, depth, facing = 1) {
  const d = depth * facing;
  const top = curve([x + d, y - h / 2], [x, y - h / 2], [x, y - h / 2 + Math.abs(d)], 6);
  const upper = curve([x, y - h / 2 + Math.abs(d)], [x, y - Math.abs(d)], [x - d, y], 8);
  const lower = curve([x - d, y], [x, y + Math.abs(d)], [x, y + h / 2 - Math.abs(d)], 8);
  const bottom = curve([x, y + h / 2 - Math.abs(d)], [x, y + h / 2], [x + d, y + h / 2], 6);
  return [...top, ...upper.slice(1), ...lower.slice(1), ...bottom.slice(1)];
}

/** A starburst's outline: `n` points between radius r and r × inner. */
export function starburst(x, y, r, { n = 14, inner = 0.8, turn = 0 } = {}) {
  const pts = [];
  for (let i = 0; i <= n * 2; i++) {
    const a = turn - Math.PI / 2 + (i / (n * 2)) * Math.PI * 2;
    const rr = i % 2 === 0 ? r : r * inner;
    pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]);
  }
  return pts;
}

function fill(ctx, pts, color, alpha = 1, op) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  if (op) ctx.globalCompositeOperation = op;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (const [px, py] of pts.slice(1)) ctx.lineTo(px, py);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * The marks: circle | underline | arrow | cross | bracket | dot | seal | highlight | star. Ink, or the accent for
 * a circle, a seal and a star; the highlighter is yellow and multiplies, so words under it stay dark.
 */
export function paintMark(ctx, kind, o, tokens, fontFamily) {
  const p = clamp01(o.p ?? 1);
  const base = { key: o.key, haze: o.haze, tone: o.tone ?? 1 };
  const { x = 0, y = 0 } = o;
  const width = o.width ?? PEN * 1.1;
  if (kind === 'circle') {
    const rx = o.r ?? 60;
    const ry = o.ry ?? rx * 0.78;
    const r = rng('loop', o.key);
    // a loop drawn the way a hand does it: it starts off the top and runs past where it began
    const pts = ring(x, y, rx, ry, { start: -2.3 + (r.next() - 0.5) * 0.6, turns: 1.12 }).map(([px, py], i) => [px + Math.sin(i * 0.6) * rx * 0.025, py]);
    return paintStroke(ctx, pts, { ...base, color: o.color ?? tokens.accent, width, progress: p, wobble: 0 }, tokens);
  }
  if (kind === 'underline') {
    const x2 = o.x2 ?? x + 200;
    const y2 = o.y2 ?? y;
    const line = curve([x, y], [(x + x2) / 2, (y + y2) / 2 + width * 1.2], [x2, y2], 12);
    paintStroke(ctx, line, { ...base, color: o.color ?? tokens.ink, width, progress: o.double ? Math.min(1, p * 2) : p }, tokens);
    if (o.double) {
      const second = curve([x + (x2 - x) * 0.06, y + width * 2.6], [(x + x2) / 2, (y + y2) / 2 + width * 3.2], [x2 - (x2 - x) * 0.04, y2 + width * 2.4], 12);
      paintStroke(ctx, second, { ...base, key: `${o.key}:2`, color: o.color ?? tokens.ink, width, progress: Math.max(0, p * 2 - 1) }, tokens);
    }
    return;
  }
  if (kind === 'arrow') {
    const x2 = o.x2 ?? x + 200;
    const y2 = o.y2 ?? y;
    const bend = o.bend ?? o.bow ?? 0.18;
    const mx = (x + x2) / 2 - (y2 - y) * bend;
    const my = (y + y2) / 2 + (x2 - x) * bend;
    const shaft = curve([x, y], [mx, my], [x2, y2], 18);
    const color = o.color ?? tokens.ink;
    paintStroke(ctx, shaft, { ...base, color, width, progress: Math.min(1, p / 0.82), wobble: 0, dash: o.dashed ? [width * 2.5, width * 2.2] : undefined }, tokens);
    if (p > 0.82) {
      const k = (p - 0.82) / 0.18;
      const ang = Math.atan2(y2 - my, x2 - mx);
      const head = o.head ?? width * 4.2;
      for (const side of [-1, 1]) {
        const a = ang + Math.PI + side * 0.48;
        paintStroke(ctx, [[x2, y2], [x2 + Math.cos(a) * head, y2 + Math.sin(a) * head]], { ...base, key: `${o.key}:head${side}`, color, width, progress: k, wobble: 0 }, tokens);
      }
    }
    return;
  }
  if (kind === 'cross') {
    const s = o.size ?? 36;
    const color = o.color ?? tokens.accent;
    paintStroke(ctx, [[x - s, y - s], [x + s, y + s]], { ...base, key: `${o.key}:a`, color, width: o.width ?? PEN * 1.6, progress: Math.min(1, p * 2), wobble: 0 }, tokens);
    paintStroke(ctx, [[x + s, y - s], [x - s, y + s]], { ...base, key: `${o.key}:b`, color, width: o.width ?? PEN * 1.6, progress: Math.max(0, p * 2 - 1), wobble: 0 }, tokens);
    return;
  }
  if (kind === 'bracket') {
    // a curly brace gathers what it spans
    const h = o.h ?? 160;
    return paintStroke(ctx, brace(x, y, h, o.depth ?? Math.min(26, h * 0.12), o.facing ?? 1), { ...base, color: o.color ?? tokens.ink, width, progress: p, wobble: 0 }, tokens);
  }
  if (kind === 'dot') {
    if (p <= 0) return;
    const R = (o.r ?? 10) * Math.min(1.15, easeOutBack(Math.min(1, p * 1.4)));
    ctx.save();
    ctx.globalAlpha *= (o.tone ?? 1) * (o.haze?.alpha ?? 1);
    ctx.fillStyle = o.color ?? tokens.ink;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0.1, R), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  if (kind === 'highlight') {
    // a chisel highlighter band from (x, y) to (x2, y2), `h` tall, laid down left to right
    if (p <= 0) return;
    const x2 = o.x2 ?? x + 300;
    const y2 = o.y2 ?? y;
    const hh = (o.h ?? 46) / 2;
    const xe = x + (x2 - x) * p;
    const ye = y + (y2 - y) * p;
    const slant = hh * 0.35;
    ctx.save();
    ctx.globalAlpha *= (o.alpha ?? 0.85) * (o.haze?.alpha ?? 1);
    fill(ctx, [[x - slant, y + hh], [x + slant, y - hh], [xe + slant, ye - hh], [xe - slant, ye + hh]], o.color ?? tokens.highlight, 1, 'multiply');
    ctx.restore();
    return;
  }
  if (kind === 'star') {
    const r = o.r ?? 34;
    const pts = [];
    for (let i = 0; i <= 10; i++) {
      const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
      const rr = i % 2 === 0 ? r : r * 0.42;
      pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]);
    }
    if (p >= 1 && o.fill !== false) fill(ctx, pts, o.fill ?? tokens.highlight, (o.haze?.alpha ?? 1) * (o.tone ?? 1), 'multiply');
    return paintStroke(ctx, pts, { ...base, color: o.color ?? tokens.ink, width, progress: p, wobble: 0 }, tokens);
  }
  if (kind === 'seal') {
    // a starburst sticker in the accent, popped on once; its words are the paper's colour
    if (p <= 0) return;
    const size = o.size ?? 60;
    const k = easeOutBack(clamp01(p * 1.6));
    ctx.save();
    ctx.globalAlpha *= clamp01(p * 3) * (o.haze?.alpha ?? 1);
    ctx.translate(x, y);
    ctx.rotate(-0.12);
    ctx.scale(Math.max(0.01, k), Math.max(0.01, k));
    const words = String(o.text ?? '').split('\n').slice(0, 2);
    const longest = Math.max(1, ...words.map((w) => [...w].length));
    const r = size * Math.max(1.05, 0.34 * longest + 0.4);
    fill(ctx, starburst(0, 0, r, { n: 16, inner: 0.86 }), o.color ?? tokens.accent);
    ctx.fillStyle = tokens.paper;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${size * 0.72}px "${fontFamily}", sans-serif`;
    words.forEach((w, i) => ctx.fillText(w, 0, (i - (words.length - 1) / 2) * size * 0.72));
    ctx.restore();
  }
}

/**
 * Lettering: the words are written in with the pen; a title also gets the grey marker shadow, written with it
 * (the shadow is painted, not recorded, so the checks read the words once).
 */
export function paintText(ctx, spec, { reveal, p, flow }, tokens) {
  const written = reveal && reveal !== 'none' ? p : 1;
  if (spec.role === 'title' && written > 0 && (spec.alpha ?? 1) > 0) {
    // grey under dark words; under light words (on a banner) a soft dark shadow instead
    const light = luminance(spec.color ?? tokens.ink) > 0.5;
    const off = Math.max(2, spec.size * 0.06);
    ctx.save();
    if (written < 1) clipWritten(ctx, spec, { p: written, flow });
    paintLines(ctx, { ...spec, x: spec.x + off, y: spec.y + off, color: light ? tokens.ink : tokens.shade, alpha: (spec.alpha ?? 1) * (light ? 0.3 : 1) });
    ctx.restore();
  }
  return drawTextWritten(ctx, spec, { p: written, flow });
}

/** The relative luminance of a #rrggbb colour (0 black, 1 white); 0 for anything else. */
function luminance(color) {
  const m = /^#([0-9a-f]{6})$/i.exec(String(color));
  if (!m) return 0;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
