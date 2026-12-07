// The pens of the archive style. Lines drawn on the table or on a document are a fine archival ink: even, steady,
// barely a wobble. Marks are the archivist's grease pencil (a red china marker): waxy, a little broken where it
// skipped on the paper, keyed so it is the same on every frame. Typed words come in a character at a time.
import { makeCanvas } from '../../../engine/runtime/canvas.js';
import { rng } from '../../../engine/runtime/random.js';
import { curve, partial, resample, ring, trace, wobble } from '../../../engine/runtime/lines.js';
import { drawTextWritten } from '../../../engine/runtime/text.js';

const clamp01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);
let scratch;

/**
 * Draw something textured by taking ink out of it (a skip of wax, a stamp's uneven ink) on a scratch canvas with
 * the same transform, then lay it on ctx at `alpha`: the texture marks the mark, never what lies under it.
 */
export function onScratch(ctx, alpha, draw) {
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  if (!scratch || scratch.canvas.width !== W || scratch.canvas.height !== H) scratch = makeCanvas(W, H);
  const s = scratch.ctx;
  s.setTransform(1, 0, 0, 1, 0, 0);
  s.globalAlpha = 1;
  s.globalCompositeOperation = 'source-over';
  s.clearRect(0, 0, W, H);
  s.setTransform(ctx.getTransform());
  s.save();
  draw(s);
  s.restore();
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha *= alpha;
  ctx.drawImage(scratch.canvas, 0, 0);
  ctx.restore();
}
const easeOutBack = (x) => 1 + 2.70158 * (x - 1) ** 3 + 1.70158 * (x - 1) ** 2;

/**
 * One line. o: { width, tone, color, progress, key, haze, dash, wobble, grease }. `grease: true` draws it with the
 * china marker: wider, waxy, broken where it skipped.
 */
export function paintStroke(ctx, points, o, tokens) {
  const grease = Boolean(o.grease);
  const width = o.width ?? (grease ? 7 : 3);
  const whole = resample(points, Math.max(10, width * 4));
  const pts = partial(wobble(whole, o.key ?? 'stroke', o.wobble ?? width * (grease ? 0.2 : 0.06), grease ? 'grease' : 'archive-ink'), o.progress ?? 1);
  if (pts.length < 2) return;
  const alpha = (o.tone ?? 1) * (o.haze?.alpha ?? 1) * (grease ? 0.92 : 1);
  const line = (c) => {
    c.strokeStyle = o.color ?? (grease ? tokens.accent : tokens.ink);
    c.lineWidth = width;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    if (o.dash) c.setLineDash(o.dash);
    trace(c, pts);
    c.stroke();
  };
  if (!grease) {
    ctx.save();
    ctx.globalAlpha *= alpha;
    line(ctx);
    ctx.restore();
    return;
  }
  onScratch(ctx, alpha, (c) => {
    line(c);
    // where the wax skipped: short gaps along the line, keyed to it
    const r = rng('grease-skip', o.key ?? 'stroke');
    c.globalCompositeOperation = 'destination-out';
    c.globalAlpha = 0.55;
    c.lineWidth = Math.max(1, width * 0.28);
    c.setLineDash([width * (0.6 + r.next()), width * (2.2 + 2 * r.next())]);
    c.lineDashOffset = r.next() * width * 4;
    c.translate(width * 0.18, -width * 0.12);
    trace(c, pts);
    c.stroke();
  });
}

/**
 * The marks, in the grease pencil unless a colour is given: circle | underline | arrow | cross | bracket | dot,
 * and seal, a round archive stamp with a word in it.
 */
export function paintMark(ctx, kind, o, tokens, fontFamily) {
  const p = clamp01(o.p ?? 1);
  const color = o.color ?? tokens.accent;
  const base = { key: o.key, haze: o.haze, color, tone: o.tone ?? 1, grease: o.grease ?? true, width: o.width };
  const { x = 0, y = 0 } = o;
  if (kind === 'circle') {
    const rx = o.r ?? 60;
    const ry = o.ry ?? rx * 0.8;
    const r = rng('china-loop', o.key);
    const pts = ring(x, y, rx, ry, { start: -2.6 + (r.next() - 0.5) * 0.5, turns: 1.1 }).map(([px, py], i) => [px + Math.sin(i * 0.5) * rx * 0.03, py]);
    return paintStroke(ctx, pts, { ...base, progress: p, wobble: 0 }, tokens);
  }
  if (kind === 'underline') {
    const x2 = o.x2 ?? x + 200;
    const y2 = o.y2 ?? y;
    return paintStroke(ctx, curve([x, y], [(x + x2) / 2, (y + y2) / 2 + 4], [x2, y2], 12), { ...base, progress: p }, tokens);
  }
  if (kind === 'arrow') {
    const x2 = o.x2 ?? x + 200;
    const y2 = o.y2 ?? y;
    const bow = o.bow ?? 0.12;
    const mx = (x + x2) / 2 - (y2 - y) * bow;
    const my = (y + y2) / 2 + (x2 - x) * bow;
    paintStroke(ctx, curve([x, y], [mx, my], [x2, y2], 16), { ...base, progress: Math.min(1, p / 0.8), wobble: 0 }, tokens);
    if (p > 0.8) {
      const k = (p - 0.8) / 0.2;
      const ang = Math.atan2(y2 - my, x2 - mx);
      const head = o.head ?? (base.width ?? 7) * 3.6;
      for (const side of [-1, 1]) {
        const a = ang + Math.PI + side * 0.5;
        paintStroke(ctx, [[x2, y2], [x2 + Math.cos(a) * head, y2 + Math.sin(a) * head]], { ...base, key: `${o.key}:head${side}`, progress: k, wobble: 0 }, tokens);
      }
    }
    return;
  }
  if (kind === 'cross') {
    const s = o.size ?? 36;
    paintStroke(ctx, [[x - s, y - s], [x + s, y + s]], { ...base, key: `${o.key}:a`, progress: Math.min(1, p * 2), wobble: 0 }, tokens);
    paintStroke(ctx, [[x + s, y - s], [x - s, y + s]], { ...base, key: `${o.key}:b`, progress: Math.max(0, p * 2 - 1), wobble: 0 }, tokens);
    return;
  }
  if (kind === 'bracket') {
    const h = o.h ?? 160;
    const d = o.depth ?? 20;
    return paintStroke(ctx, [[x + d, y - h / 2], [x, y - h / 2], [x, y + h / 2], [x + d, y + h / 2]], { ...base, progress: p, wobble: 0 }, tokens);
  }
  if (kind === 'dot') {
    if (p <= 0) return;
    ctx.save();
    ctx.globalAlpha *= (o.tone ?? 1) * (o.haze?.alpha ?? 1);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0.1, (o.r ?? 10) * Math.min(1, p * 1.5)), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  if (kind === 'seal') {
    // a round stamp pressed on once: two rings and a word, the ink uneven
    if (p <= 0) return;
    const size = o.size ?? 60;
    const k = 1 + 0.18 * (1 - easeOutBack(clamp01(p * 1.6)));
    onScratch(ctx, clamp01(p * 3) * (o.haze?.alpha ?? 1) * 0.88, (c) => {
      c.translate(x, y);
      c.rotate(o.rotate ?? -0.18);
      c.scale(k, k);
      c.strokeStyle = color;
      c.fillStyle = color;
      for (const [rr, lw] of [[size, size * 0.08], [size * 0.82, size * 0.035]]) {
        c.lineWidth = lw;
        c.beginPath();
        c.arc(0, 0, rr, 0, Math.PI * 2);
        c.stroke();
      }
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const word = String(o.text ?? '').slice(0, 10);
      c.font = `700 ${Math.min(size * 0.5, (size * 2.6) / Math.max(1, [...word].length))}px "${fontFamily}", serif`;
      c.fillText(word, 0, 0);
      speckle(c, size * 1.1, o.key);
    });
  }
}

/** Uneven ink: small specks taken out of what was just drawn around the origin, keyed. */
export function speckle(ctx, r, key) {
  const g = rng('speckle', key ?? 'stamp');
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 70; i++) {
    const a = g.next() * Math.PI * 2;
    const d = Math.sqrt(g.next()) * r;
    ctx.globalAlpha = 0.3 + 0.6 * g.next();
    ctx.beginPath();
    ctx.arc(Math.cos(a) * d, Math.sin(a) * d, 0.8 + g.next() * r * 0.035, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Typed words come in a character at a time, the way a typewriter strikes them. */
export function paintText(ctx, spec, { reveal, p, flow }) {
  const written = reveal && reveal !== 'none' ? p : 1;
  const n = Math.max(1, [...String(spec.text).replace(/\s/g, '')].length);
  return drawTextWritten(ctx, spec, { p: written >= 1 ? 1 : Math.floor(written * n) / n, flow });
}
