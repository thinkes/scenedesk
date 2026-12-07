// Pictures on the paper. A keyed PNG (or code-drawn art) is drawn into the ink layer and, while it is being
// revealed, masked: `bleed` lets it soak in from keyed points like ink spreading in wet paper, `wipe` sweeps a
// brush-edged mask across it, `fade` brings it up evenly. At p = 1 it is drawn whole, exactly as it is.
import { rng } from '../../../engine/runtime/random.js';

// The asset's box in frame pixels, through the context's transform.
function deviceBox(ctx, x, y, w, h) {
  const m = ctx.getTransform();
  return { x: m.a * x + m.e, y: m.d * y + m.f, w: m.a * w, h: m.d * h };
}

function drawPlain(ctx, img, o, alpha) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(o.x + o.w / 2, o.y + o.h / 2);
  if (o.rotate) ctx.rotate(o.rotate);
  if (o.flip) ctx.scale(-1, 1);
  ctx.drawImage(img, -o.w / 2, -o.h / 2, o.w, o.h);
  ctx.restore();
}

// The bleed mask: soft blots at keyed points that grow with p until they cover the whole box.
function bleedMask(mctx, box, p, key) {
  const r = rng('bleed', key);
  const n = 14;
  const span = Math.hypot(box.w, box.h);
  for (let i = 0; i < n; i++) {
    const cx = box.x + box.w * (0.2 + 0.6 * r.next());
    const cy = box.y + box.h * (0.2 + 0.6 * r.next());
    const delay = r.next() * 0.45;
    const reach = (0.35 + 0.5 * r.next()) * span;
    const k = Math.max(0, (p - delay) / (1 - delay));
    const radius = reach * k ** 0.75;
    if (radius < 0.5) continue;
    const g = mctx.createRadialGradient(cx, cy, radius * 0.35, cx, cy, radius);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    mctx.fillStyle = g;
    mctx.beginPath();
    mctx.arc(cx, cy, radius, 0, Math.PI * 2);
    mctx.fill();
  }
}

// The wipe mask: a brush edge, jagged by bristle rows, sweeping left to right.
function wipeMask(mctx, box, p, key) {
  const r = rng('wipe', key);
  const front = box.x - box.w * 0.15 + box.w * 1.3 * p;
  const rows = Math.max(8, Math.round(box.h / 6));
  mctx.fillStyle = 'rgba(0,0,0,1)';
  mctx.beginPath();
  mctx.moveTo(box.x - 2, box.y - 2);
  for (let i = 0; i <= rows; i++) {
    const y = box.y + (box.h * i) / rows;
    const jag = (r.next() - 0.5) * box.w * 0.06 + Math.sin(i * 0.7 + r.next()) * box.w * 0.02;
    mctx.lineTo(front + jag, y);
  }
  mctx.lineTo(box.x - 2, box.y + box.h + 2);
  mctx.closePath();
  mctx.fill();
}

/**
 * @param {CanvasRenderingContext2D} ctx the layer, set to its transform
 * @param {CanvasImageSource & { width: number, height: number }} img
 * @param {object} o x, y, w, h, alpha, haze, reveal, p, key, flip, rotate, pose: { from, p }, parts
 * @param {{ scratch: { canvas, ctx }, mask: { canvas, ctx }, image: (name: string) => any }} tools
 */
export function paintAsset(ctx, img, o, tools) {
  const alpha = (o.alpha ?? 1) * (o.haze?.alpha ?? 1);
  // a pose change: the pose before fades out as this one fades in
  if (o.pose?.from) {
    const before = tools.image(o.pose.from);
    const k = Math.min(1, Math.max(0, o.pose.p ?? 1));
    if (before && k < 1) drawPlain(ctx, before, o, alpha * (1 - k));
    if (k <= 0) return;
    paintAsset(ctx, img, { ...o, pose: undefined, alpha: (o.alpha ?? 1) * k }, tools);
    return;
  }
  const reveal = o.reveal ?? 'none';
  const p = o.p ?? 1;
  if (reveal === 'none' || p >= 1) {
    drawPlain(ctx, img, o, alpha);
    if (o.parts) paintParts(ctx, o, tools, alpha);
    return;
  }
  if (p <= 0) return;
  if (reveal === 'fade') {
    drawPlain(ctx, img, o, alpha * p);
    return;
  }
  // draw it to the scratch canvas in frame pixels, mask it there, and lay it into the layer
  const { scratch, mask } = tools;
  const box = deviceBox(ctx, o.x, o.y, o.w, o.h);
  const pad = 4;
  const bx = Math.floor(Math.min(box.x, box.x + box.w)) - pad;
  const by = Math.floor(Math.min(box.y, box.y + box.h)) - pad;
  const bw = Math.ceil(Math.abs(box.w)) + pad * 2;
  const bh = Math.ceil(Math.abs(box.h)) + pad * 2;
  const s = scratch.ctx;
  const m = mask.ctx;
  s.setTransform(1, 0, 0, 1, 0, 0);
  m.setTransform(1, 0, 0, 1, 0, 0);
  s.clearRect(bx, by, bw, bh);
  m.clearRect(bx, by, bw, bh);
  s.setTransform(ctx.getTransform());
  drawPlain(s, img, o, 1);
  s.setTransform(1, 0, 0, 1, 0, 0);
  const area = { x: Math.min(box.x, box.x + box.w), y: Math.min(box.y, box.y + box.h), w: Math.abs(box.w), h: Math.abs(box.h) };
  if (reveal === 'wipe') wipeMask(m, area, p, o.key);
  else bleedMask(m, area, p, o.key);
  s.globalCompositeOperation = 'destination-in';
  s.drawImage(mask.canvas, bx, by, bw, bh, bx, by, bw, bh);
  s.globalCompositeOperation = 'source-over';
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha *= alpha;
  ctx.drawImage(scratch.canvas, bx, by, bw, bh, bx, by, bw, bh);
  ctx.restore();
  s.clearRect(bx, by, bw, bh);
  m.clearRect(bx, by, bw, bh);
}

// A simple rig: parts named `<asset>.<part>` drawn over the base, each turned about its pivot (a share of the
// asset's box) and moved.
function paintParts(ctx, o, tools, alpha) {
  for (const [part, rig] of Object.entries(o.parts)) {
    const img = tools.image(`${o.name}.${part}`);
    if (!img) continue;
    const [px, py] = rig.pivot ?? [0.5, 0.5];
    const [tx, ty] = rig.translate ?? [0, 0];
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.translate(o.x + o.w * px + tx, o.y + o.h * py + ty);
    ctx.rotate(rig.rotate ?? 0);
    ctx.drawImage(img, -o.w * px, -o.h * py, o.w, o.h);
    ctx.restore();
  }
}
