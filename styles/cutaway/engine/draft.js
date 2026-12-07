// The drafting table of the cutaway style: the paper (a pale grid, finer lines inside heavier ones every fifth),
// the technical pen (an even, unwobbling line in two weights) and the marks a draughtsman adds: a ring round a
// part, an underline, a leader arrow, a cross, a bracket, a dot, and a tag (a boxed word, the drawing's stamp).
import { makeCanvas } from '../../../engine/runtime/canvas.js';
import { curve, partial, resample, ring, trace } from '../../../engine/runtime/lines.js';

const clamp01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);

/** A colour from a token name or a colour string. */
export const tint = (tokens, c, fallback) => (c === undefined ? fallback : tokens[c] ?? c);

/** Mix two #rrggbb colours: t = 0 is a, 1 is b. */
export function mix(a, b, t) {
  const p = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * clamp01(t)).toString(16).padStart(2, '0')).join('')}`;
}

// ----------------------------------------------------------------------------------------------- the paper

/** The grid's tile: five cells a side, the heavier line on its edges. One cell is a fortieth of the frame's height. */
export function makeSheet({ h, tokens }) {
  const cell = Math.max(6, Math.round(h / 40));
  const n = cell * 5;
  const tile = makeCanvas(n, n);
  const c = tile.ctx;
  c.fillStyle = tokens.paper;
  c.fillRect(0, 0, n, n);
  const line = (x0, y0, x1, y1, width, alpha) => {
    c.globalAlpha = alpha;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(x0, y0);
    c.lineTo(x1, y1);
    c.stroke();
  };
  c.strokeStyle = tokens.grid;
  for (let i = 1; i < 5; i++) {
    line(i * cell + 0.5, 0, i * cell + 0.5, n, 1, 0.55);
    line(0, i * cell + 0.5, n, i * cell + 0.5, 1, 0.55);
  }
  line(0.5, 0, 0.5, n, Math.max(1, h / 900), 1);
  line(0, 0.5, n, 0.5, Math.max(1, h / 900), 1);
  return { tile: tile.canvas, cell, patterns: new WeakMap() };
}

const matrix = (size, cam) => {
  const s = cam?.scale ?? 1;
  return new DOMMatrix([s, 0, 0, s, size.w / 2 - (size.w / 2) * s + (cam?.dx ?? 0), size.h / 2 - (size.h / 2) * s + (cam?.dy ?? 0)]);
};

/** Lay the grid over the frame as the camera sees it: it stays on the paper under any pan or push. */
export function drawSheet(ctx, sheet, size, cam) {
  let pat = sheet.patterns.get(ctx);
  if (!pat) {
    pat = ctx.createPattern(sheet.tile, 'repeat');
    sheet.patterns.set(ctx, pat);
  }
  pat.setTransform(matrix(size, cam));
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = pat;
  ctx.fillRect(0, 0, size.w, size.h);
  ctx.restore();
}

// ----------------------------------------------------------------------------------------------- the pen

/** One technical-pen line: even, round-ended, drawn along as `progress` goes. o: { width, tone, color, progress, dash, haze }. */
export function paintStroke(ctx, points, o, tokens) {
  const width = o.width ?? 3;
  const pts = partial(resample(points, Math.max(8, width * 4)), o.progress ?? 1);
  if (pts.length < 2) return;
  ctx.save();
  ctx.globalAlpha *= (o.tone ?? 1) * (o.haze?.alpha ?? 1);
  ctx.strokeStyle = tint(tokens, o.color, tokens.ink);
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (o.dash) ctx.setLineDash(o.dash);
  trace(ctx, pts);
  ctx.stroke();
  ctx.restore();
}

/** A slender filled arrowhead at (x, y), pointing along `ang`. */
export function arrowhead(ctx, x, y, ang, size, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(ang + Math.PI - 0.28) * size, y + Math.sin(ang + Math.PI - 0.28) * size);
  ctx.lineTo(x + Math.cos(ang + Math.PI) * size * 0.78, y + Math.sin(ang + Math.PI) * size * 0.78);
  ctx.lineTo(x + Math.cos(ang + Math.PI + 0.28) * size, y + Math.sin(ang + Math.PI + 0.28) * size);
  ctx.closePath();
  ctx.fill();
}

/**
 * The marks: circle | underline | arrow | cross | bracket | dot | seal. A circle, an underline, a cross and a seal
 * (here a tag: a word in a double box, the drawing's stamp) in the accent; an arrow, a bracket and a dot in ink.
 */
export function paintMark(ctx, kind, o, tokens, fontFamily) {
  const p = clamp01(o.p ?? 1);
  const base = { haze: o.haze, tone: o.tone ?? 1, width: o.width ?? 3.5 };
  const { x = 0, y = 0 } = o;
  if (kind === 'circle') {
    const rx = o.r ?? 60;
    const pts = ring(x, y, rx, o.ry ?? rx, { start: -Math.PI / 2, turns: 1 });
    return paintStroke(ctx, pts, { ...base, color: tint(tokens, o.color, tokens.accent), progress: p }, tokens);
  }
  if (kind === 'underline') {
    const x2 = o.x2 ?? x + 200;
    return paintStroke(ctx, [[x, y], [x2, o.y2 ?? y]], { ...base, color: tint(tokens, o.color, tokens.accent), progress: p }, tokens);
  }
  if (kind === 'arrow') {
    const x2 = o.x2 ?? x + 200;
    const y2 = o.y2 ?? y;
    const bow = o.bow ?? 0;
    const mx = (x + x2) / 2 - (y2 - y) * bow;
    const my = (y + y2) / 2 + (x2 - x) * bow;
    const color = tint(tokens, o.color, tokens.ink);
    const head = o.head ?? base.width * 5;
    const pts = curve([x, y], [mx, my], [x2, y2], 16);
    // the shaft stops short of the point, where the head takes over
    const ang = Math.atan2(y2 - my, x2 - mx);
    const shaft = bow ? pts : [[x, y], [x2 - Math.cos(ang) * head * 0.7, y2 - Math.sin(ang) * head * 0.7]];
    paintStroke(ctx, shaft, { ...base, width: base.width * 0.8, color, progress: Math.min(1, p / 0.85) }, tokens);
    if (p > 0.85) {
      ctx.save();
      ctx.globalAlpha *= (o.haze?.alpha ?? 1) * ((p - 0.85) / 0.15);
      arrowhead(ctx, x2, y2, ang, head, color);
      ctx.restore();
    }
    return;
  }
  if (kind === 'cross') {
    const s = o.size ?? 36;
    const color = tint(tokens, o.color, tokens.accent);
    paintStroke(ctx, [[x - s, y - s], [x + s, y + s]], { ...base, color, progress: Math.min(1, p * 2) }, tokens);
    paintStroke(ctx, [[x + s, y - s], [x - s, y + s]], { ...base, color, progress: Math.max(0, p * 2 - 1) }, tokens);
    return;
  }
  if (kind === 'bracket') {
    const h = o.h ?? 160;
    const d = o.depth ?? 18;
    return paintStroke(ctx, [[x + d, y - h / 2], [x, y - h / 2], [x, y + h / 2], [x + d, y + h / 2]], { ...base, color: tint(tokens, o.color, tokens.ink), progress: p }, tokens);
  }
  if (kind === 'dot') {
    if (p <= 0) return;
    ctx.save();
    ctx.globalAlpha *= (o.tone ?? 1) * (o.haze?.alpha ?? 1);
    ctx.fillStyle = tint(tokens, o.color, tokens.ink);
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0.1, (o.r ?? 10) * Math.min(1, p * 1.5)), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  if (kind === 'seal') {
    // a tag: the word in capitals inside a double box, the box drawn round, then the word
    if (p <= 0) return;
    const size = o.size ?? 60;
    const word = String(o.text ?? '').slice(0, 12);
    const color = tint(tokens, o.color, tokens.accent);
    ctx.save();
    ctx.font = `600 ${size * 0.62}px "${fontFamily}", sans-serif`;
    const tw = Math.max(size * 1.2, ctx.measureText(word.toUpperCase()).width + size * 0.7);
    const th = size * 1.05;
    const box = (inset) => [[x - tw / 2 + inset, y - th / 2 + inset], [x + tw / 2 - inset, y - th / 2 + inset], [x + tw / 2 - inset, y + th / 2 - inset], [x - tw / 2 + inset, y + th / 2 - inset], [x - tw / 2 + inset, y - th / 2 + inset]];
    paintStroke(ctx, box(0), { ...base, width: Math.max(2, size * 0.06), color, progress: Math.min(1, p / 0.6) }, tokens);
    paintStroke(ctx, box(size * 0.12), { ...base, width: Math.max(1, size * 0.025), color, progress: Math.min(1, p / 0.6) }, tokens);
    if (p > 0.6) {
      ctx.globalAlpha *= (o.haze?.alpha ?? 1) * ((p - 0.6) / 0.4);
      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(word.toUpperCase(), x, y + size * 0.03);
    }
    ctx.restore();
  }
}
