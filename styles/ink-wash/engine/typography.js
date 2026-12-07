// Words in ink. Titles use the calligraphy family with a dry-ink texture; labels use the label family. Both go
// through drawText, so the checks read them (role title or label). A text `write` reveal brings the words in
// along the line, the way a brush writes them, or down the column for vertical writing (flow 'down').
import { drawText } from '../../../engine/runtime/text.js';
import { rng } from '../../../engine/runtime/random.js';

/**
 * @param {CanvasRenderingContext2D} ctx at the layer's transform
 * @param {object} spec what drawText takes
 * @param {{ reveal: string, p: number, flow?: 'across' | 'down' }} how
 * @param {{ canvas, ctx }} scratch
 */
export function paintText(ctx, spec, { reveal, p, flow = 'across' }, scratch) {
  const textured = spec.role === 'title';
  if ((!reveal || reveal === 'none' || p >= 1) && !textured) return drawText(ctx, spec);
  if (p <= 0) {
    // nothing shows yet, but the words are on screen to be read from now on
    return drawText(ctx, { ...spec, alpha: 0 });
  }
  const s = scratch.ctx;
  s.setTransform(ctx.getTransform());
  const box = drawText(s, spec);
  s.setTransform(1, 0, 0, 1, 0, 0);
  const pad = Math.ceil(spec.size * 0.4);
  const bx = Math.floor(box.x) - pad;
  const by = Math.floor(box.y) - pad;
  const bw = Math.ceil(box.w) + pad * 2;
  const bh = Math.ceil(box.h) + pad * 2;
  if (textured) {
    // dry-ink texture: fine gaps where the brush skipped
    const r = rng('title-ink', spec.id, spec.text);
    s.save();
    s.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < Math.round((bw * bh) / 900); i++) {
      s.globalAlpha = 0.25 + 0.5 * r.next();
      const x = bx + r.next() * bw;
      const y = by + r.next() * bh;
      s.fillRect(x, y, 1 + r.next() * spec.size * 0.08, 0.6 + r.next() * 1.2);
    }
    s.restore();
  }
  if (reveal && reveal !== 'none' && p < 1) {
    const down = flow === 'down';
    const front = down ? by + bh * p * 1.15 : bx + bw * p * 1.15;
    const g = down ? s.createLinearGradient(0, front - spec.size * 0.9, 0, front) : s.createLinearGradient(front - spec.size * 0.9, 0, front, 0);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    s.save();
    s.globalCompositeOperation = 'destination-in';
    s.fillStyle = g;
    s.fillRect(bx, by, bw, bh);
    s.restore();
  }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(scratch.canvas, bx, by, bw, bh, bx, by, bw, bh);
  ctx.restore();
  s.clearRect(bx, by, bw, bh);
  return box;
}
