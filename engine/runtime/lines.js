// Lines as lists of points, for the styles that draw with a pen: cut a line to how far it has been drawn, add
// points so a straight line can wobble, follow a line, make circles, curves and boxes. Pure; runs in Node and in
// the page. Nothing here is random: a hand's wobble is keyed (rng), so a frame is the same on every render.
import { rng } from './random.js';

/** The length of a polyline. */
export function pathLength(points) {
  let n = 0;
  for (let i = 1; i < points.length; i++) n += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
  return n;
}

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

/** A hand's wobble: a slow sideways drift along the line, fixed by the key (and a namespace per pen). */
export function wobble(points, key, amount, space = 'marker') {
  if (amount <= 0 || points.length < 2) return points;
  const r = rng(space, key);
  const p1 = r.next() * 6.28;
  const p2 = r.next() * 6.28;
  return points.map(([x, y], i) => {
    const ends = i === 0 || i === points.length - 1 ? 0.4 : 1;
    return [x + amount * ends * Math.sin(i * 0.9 + p1), y + amount * ends * Math.sin(i * 1.3 + p2)];
  });
}

/** Trace a smooth line through points onto the context's path (quadratic curves through the midpoints). */
export function trace(ctx, pts) {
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

/** A circle or ellipse as a polyline, `turns` of a full turn from `start` (radians). */
export function ring(x, y, rx, ry, { start = -Math.PI / 2, turns = 1, n = 36 } = {}) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = start + (i / n) * Math.PI * 2 * turns;
    pts.push([x + Math.cos(a) * rx, y + Math.sin(a) * ry]);
  }
  return pts;
}

/** A quadratic curve from a through the pull of c to b, as n + 1 points. */
export function curve([ax, ay], [cx, cy], [bx, by], n = 16) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    pts.push([(1 - u) ** 2 * ax + 2 * (1 - u) * u * cx + u * u * bx, (1 - u) ** 2 * ay + 2 * (1 - u) * u * cy + u * u * by]);
  }
  return pts;
}

/** A box as a closed polyline from its top-left corner, clockwise; `r` rounds its corners. */
export function box(x, y, w, h, r = 0) {
  if (!(r > 0)) return [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]];
  const q = Math.min(r, w / 2, h / 2);
  const corner = (cx, cy, from) => ring(cx, cy, q, q, { start: from, turns: 0.25, n: 6 });
  return [...corner(x + w - q, y + q, -Math.PI / 2), ...corner(x + w - q, y + h - q, 0), ...corner(x + q, y + h - q, Math.PI / 2), ...corner(x + q, y + q, Math.PI), [x + w - q, y]];
}

/** The point at the share `u` of a polyline's length, and the direction it runs there (radians). */
export function along(points, u) {
  if (points.length < 2) return { x: points[0]?.[0] ?? 0, y: points[0]?.[1] ?? 0, angle: 0 };
  const total = pathLength(points);
  let target = Math.min(1, Math.max(0, u)) * total;
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    const seg = Math.hypot(x1 - x0, y1 - y0);
    if (target <= seg || i === points.length - 1) {
      const k = seg > 0 ? Math.min(1, target / seg) : 0;
      return { x: x0 + (x1 - x0) * k, y: y0 + (y1 - y0) * k, angle: Math.atan2(y1 - y0, x1 - x0) };
    }
    target -= seg;
  }
  const [x, y] = points.at(-1);
  return { x, y, angle: 0 };
}
