// The brush. A stroke follows a Catmull-Rom spline through its points; its width follows the pressure of a
// brush that touches down, swells and lifts; a dry brush breaks into bristle streaks named by the stroke's key,
// so the same stroke is the same every frame; `progress` reveals it by arc length, the way it was painted.
import { rng } from '../../../engine/runtime/random.js';

/** Points along a Catmull-Rom spline through `points`, about `step` apart, with their arc length. */
export function spline(points, step = 3) {
  if (points.length < 2) return { pts: points.map((p) => [p[0], p[1]]), len: [0], total: 0 };
  const P = [points[0], ...points, points[points.length - 1]];
  const out = [[points[0][0], points[0][1]]];
  for (let i = 1; i < P.length - 2; i++) {
    const [p0, p1, p2, p3] = [P[i - 1], P[i], P[i + 1], P[i + 2]];
    const seg = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const n = Math.max(1, Math.ceil(seg / step));
    for (let k = 1; k <= n; k++) {
      const t = k / n;
      const t2 = t * t;
      const t3 = t2 * t;
      const c = (a, b, c2, d) => 0.5 * (2 * b + (-a + c2) * t + (2 * a - 5 * b + 4 * c2 - d) * t2 + (-a + 3 * b - 3 * c2 + d) * t3);
      out.push([c(p0[0], p1[0], p2[0], p3[0]), c(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  const len = [0];
  for (let i = 1; i < out.length; i++) len.push(len[i - 1] + Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]));
  return { pts: out, len, total: len[len.length - 1] };
}

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// The pressure along a stroke (u from 0 to 1): touch down, swell, lift; a little keyed unevenness.
function pressureAt(u, o, r0, r1) {
  if (Array.isArray(o.pressure) && o.pressure.length > 1) {
    const x = u * (o.pressure.length - 1);
    const i = Math.min(o.pressure.length - 2, Math.floor(x));
    return o.pressure[i] + (o.pressure[i + 1] - o.pressure[i]) * (x - i);
  }
  const tin = o.taperIn ?? 0.14;
  const tout = o.taperOut ?? 0.26;
  const shape = (0.25 + 0.75 * smooth(0, tin, u) ** 0.8) * (0.08 + 0.92 * smooth(1, 1 - tout, u) ** 0.9);
  const wobble = 1 + 0.12 * Math.sin(u * 9.4 + r0 * 6.28) + 0.06 * Math.sin(u * 23.1 + r1 * 6.28);
  return shape * wobble;
}

/**
 * Paint a stroke.
 * @param {CanvasRenderingContext2D} ctx already set to the layer's transform
 * @param {[number, number][]} points
 * @param {{ width?: number, tone?: number, progress?: number, dry?: number, key: string, color?: string,
 *   haze: { alpha: number }, pressure?: number[], taperIn?: number, taperOut?: number, alpha?: number }} o
 * @param {string} ink the default colour
 */
export function paintStroke(ctx, points, o, ink) {
  const { pts, len, total } = spline(points, 2.5);
  if (total <= 0) return;
  const upto = total * (o.progress ?? 1);
  if (upto <= 0.5) return;
  const r = rng('stroke', o.key);
  const r0 = r.next();
  const r1 = r.next();
  const width = o.width ?? 8;
  const alpha = Math.min(1, (o.tone ?? 1) * (o.alpha ?? 1) * (o.haze?.alpha ?? 1));
  const dry = Math.min(1, Math.max(0, o.dry ?? 0));
  const color = o.color ?? ink;

  // the samples painted so far, each with its half width
  const left = [];
  const right = [];
  const centre = [];
  for (let i = 0; i < pts.length; i++) {
    if (len[i] > upto) break;
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    let nx = -(b[1] - a[1]);
    let ny = b[0] - a[0];
    const nl = Math.hypot(nx, ny) || 1;
    nx /= nl;
    ny /= nl;
    const u = len[i] / total;
    // the tip of a stroke still being painted is round, not tapered
    const lift = o.progress < 1 ? Math.max(0.55, smooth(upto, upto - width * 2, len[i])) : 1;
    const hw = (width / 2) * pressureAt(u, o, r0, r1) * (o.progress < 1 && len[i] > upto - width * 2 ? lift : 1);
    centre.push([pts[i][0], pts[i][1], hw, nx, ny, u]);
    left.push([pts[i][0] + nx * hw, pts[i][1] + ny * hw]);
    right.push([pts[i][0] - nx * hw, pts[i][1] - ny * hw]);
  }
  if (centre.length < 2) return;

  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // the wet body
  const body = dry > 0 ? alpha * (1 - 0.72 * dry) : alpha;
  if (body > 0.003) {
    ctx.globalAlpha = body;
    ctx.beginPath();
    ctx.moveTo(left[0][0], left[0][1]);
    for (let i = 1; i < left.length; i++) ctx.lineTo(left[i][0], left[i][1]);
    for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
    ctx.closePath();
    ctx.fill();
    // a round cap where the brush is now
    const tip = centre[centre.length - 1];
    if ((o.progress ?? 1) < 1) {
      ctx.beginPath();
      ctx.arc(tip[0], tip[1], tip[2], 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // dry brush: bristles, broken where the brush ran out of ink, more so toward the end
  if (dry > 0) {
    const count = Math.max(6, Math.min(28, Math.round(width / 2.2)));
    const bristles = [];
    for (let b = 0; b < count; b++) bristles.push({ off: (b + 0.5) / count - 0.5 + (r.next() - 0.5) * (0.7 / count), w: 0.6 + r.next() * 0.9, phase: r.next() * 100, ink: 0.6 + 0.4 * r.next() });
    ctx.globalAlpha = alpha;
    for (const br of bristles) {
      ctx.lineWidth = Math.max(0.6, (width / count) * 1.7 * br.w);
      ctx.beginPath();
      let pen = false;
      for (const [x, y, hw, nx, ny, u] of centre) {
        const gapNoise = 0.5 + 0.5 * Math.sin(u * 37 + br.phase) * Math.cos(u * 61 + br.phase * 0.7);
        const runningOut = dry * (0.3 + 0.9 * u) * (1.15 - br.ink);
        const gap = gapNoise < runningOut * 1.4;
        const px = x + nx * hw * 2 * br.off;
        const py = y + ny * hw * 2 * br.off;
        if (gap) pen = false;
        else if (!pen) {
          ctx.moveTo(px, py);
          pen = true;
        } else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
  }
  ctx.restore();
}
