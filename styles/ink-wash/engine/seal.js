// The seal: a vermilion stamp made by code. It presses into the paper over the second half of its p, settling
// from 6 % too large to its size as the ink transfers, with the uneven bite of a real stamp. The characters are
// carved out of the red. One to four characters: one fills the square, two stand in a column, three or four
// read right column first, top to bottom.
import { rng } from '../../../engine/runtime/random.js';

/**
 * @param {CanvasRenderingContext2D} ctx at the layer's transform
 * @param {{ x?: number, y?: number, size?: number, text?: string, p?: number, key: string, color?: string, haze?: object }} o
 * @param {{ seal: string, paper: string }} tokens
 * @param {string} family the title family
 * @param {{ canvas, ctx }} scratch a frame-sized canvas
 */
export function paintSeal(ctx, o, tokens, family, scratch) {
  const p = o.p ?? 1;
  if (p <= 0.5) return;
  const k = Math.min(1, (p - 0.5) / 0.5);
  const size = o.size ?? 96;
  const scale = 1.06 - 0.06 * (1 - (1 - k) ** 3);
  const transfer = Math.min(1, k * 1.6);
  const chars = [...String(o.text ?? '印')].slice(0, 4);
  const r = rng('seal', o.key);
  const s = scratch.ctx;
  const m = ctx.getTransform();
  // the stamp, drawn in frame pixels on the scratch canvas, then laid in
  const cx = m.a * (o.x ?? 0) + m.e;
  const cy = m.d * (o.y ?? 0) + m.f;
  const side = size * m.a * scale;
  const half = side / 2;
  const pad = 6;
  s.save();
  s.setTransform(1, 0, 0, 1, 0, 0);
  s.clearRect(cx - half - pad, cy - half - pad, side + pad * 2, side + pad * 2);
  s.translate(cx, cy);
  s.rotate((r.next() - 0.5) * 0.05);
  // an uneven square
  s.fillStyle = o.color ?? tokens.seal;
  s.beginPath();
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  corners.forEach(([sx, sy], i) => {
    const jx = (r.next() - 0.5) * side * 0.025;
    const jy = (r.next() - 0.5) * side * 0.025;
    if (i === 0) s.moveTo(sx * half + jx, sy * half + jy);
    else s.lineTo(sx * half + jx, sy * half + jy);
  });
  s.closePath();
  s.fill();
  // the carving: a thin inner border and the characters, cut out of the red
  s.globalCompositeOperation = 'destination-out';
  s.lineWidth = side * 0.035;
  s.strokeStyle = '#000';
  s.strokeRect(-half * 0.84, -half * 0.84, half * 1.68, half * 1.68);
  s.fillStyle = '#000';
  s.textAlign = 'center';
  s.textBaseline = 'middle';
  const cells = chars.length === 1 ? [[0, 0, 1.25]] : chars.length === 2 ? [[0, -0.36, 0.7], [0, 0.36, 0.7]] : chars.length === 3 ? [[0.36, -0.36, 0.66], [0.36, 0.36, 0.66], [-0.36, 0, 0.9]] : [[0.36, -0.36, 0.66], [0.36, 0.36, 0.66], [-0.36, -0.36, 0.66], [-0.36, 0.36, 0.66]];
  chars.forEach((ch, i) => {
    const [ux, uy, fs] = cells[i];
    s.font = `${Math.round(side * 0.62 * fs)}px "${family}", serif`;
    s.fillText(ch, ux * half * 1.0, uy * half * 1.0 + side * 0.02);
  });
  // the bite of the stamp: specks where the ink did not take
  for (let i = 0; i < 70; i++) {
    const x = (r.next() - 0.5) * side;
    const y = (r.next() - 0.5) * side;
    s.globalAlpha = 0.35 + 0.65 * r.next();
    s.beginPath();
    s.arc(x, y, side * (0.004 + 0.014 * r.next() ** 2), 0, Math.PI * 2);
    s.fill();
  }
  s.restore();
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha *= transfer * (o.haze?.alpha ?? 1);
  ctx.drawImage(scratch.canvas, cx - half - pad, cy - half - pad, side + pad * 2, side + pad * 2, cx - half - pad, cy - half - pad, side + pad * 2, side + pad * 2);
  ctx.restore();
  s.setTransform(1, 0, 0, 1, 0, 0);
  s.clearRect(cx - half - pad, cy - half - pad, side + pad * 2, side + pad * 2);
}
