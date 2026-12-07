// The cutaway style's own calls. Everything draws through the kit; every call needs a key; colours are tokens.
//
//   kit.machine({ key, parts, x, y, yaw, pitch, scale, explode, cut, hidden, p })   parts in 3D (solid.js), turned,
//       pulled apart, cut open; returns { at([x, y, z]), of(id, [x, y, z]) } → { x, y }, to hang labels and flows on
//   kit.callout({ key, x, y, text, to, n, end, align, p })   a numbered balloon or a label, its leader to `to`
//   kit.dimension({ key, from, to, text, offset, p })         a dimension line between two points, with its measure
//   kit.flow({ key, path, t, p, color, width, speed })        a coloured flow along a path, chevrons moving with t
//   kit.detail({ key, x, y, r, label, p })                    a detail circle (dash-dot) with its letter
//   kit.spring({ key, from, to, coils, r, p })                a coil spring between two points
//   kit.titleBlock({ key, title, sub, n, x, y, w, p })        the drawing's title block
import { partial, resample, ring } from '../../../engine/runtime/lines.js';
import { arrowhead, mix, tint } from './draft.js';
import { assemble, makeView, placePoint } from './solid.js';

const clamp01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);
const span = (p, a, b) => clamp01((p - a) / (b - a));
const prog = (p, a, b) => (p < 1 ? span(p, a, b) : undefined);
const QUIET = 'pen';
const lineFor = (kit, k = 1) => Math.max(1.2, (3 * kit.size.h * k) / 1080);
const pt = (v) => (Array.isArray(v) ? v : [v.x, v.y]);

// the light comes from the upper left, in the viewer's space
const LIGHT = (() => {
  const v = [-0.5, 0.75, 0.45];
  const l = Math.hypot(...v);
  return v.map((x) => x / l);
})();

function faceFill(face, base, tokens) {
  if (face.kind === 'inside') return mix(base, tokens.ink, 0.36);
  if (face.kind === 'section') return mix(base, '#ffffff', 0.35);
  const [x, y, z] = face.eyeNormal;
  const lit = (x * LIGHT[0] + y * LIGHT[1] + z * LIGHT[2]) / (Math.hypot(x, y, z) || 1);
  return lit >= 0 ? mix(base, '#ffffff', lit * 0.5) : mix(base, tokens.ink, -lit * 0.3);
}

const polygon = (ctx, pts) => {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (const [x, y] of pts.slice(1)) ctx.lineTo(x, y);
  ctx.closePath();
};

// section lining: thin lines at 45° across a cut face
function lining(ctx, pts, gap, color, width) {
  const xs = pts.map((q) => q[0]);
  const ys = pts.map((q) => q[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  ctx.save();
  polygon(ctx, pts);
  ctx.clip();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  for (let c = x0 - (y1 - y0); c < x1; c += gap) {
    ctx.moveTo(c, y1);
    ctx.lineTo(c + (y1 - y0), y0);
  }
  ctx.stroke();
  ctx.restore();
}

/** A machine in 3D: its parts drawn in line art, outlined in a heavier line, cut faces lined, hidden edges dashed. */
export function machine(kit, o = {}) {
  const { key, parts = [], z = 1 } = o;
  if (!key) throw new Error('kit.machine needs a key');
  const { w, h } = kit.size;
  const view = makeView({ x: o.x ?? w / 2, y: o.y ?? h / 2, yaw: o.yaw ?? -30, pitch: o.pitch ?? 22, scale: o.scale ?? 1 });
  const explode = o.explode ?? 0;
  const order = assemble(parts, view, { explode, cut: o.cut ?? 0 });
  const n = Math.max(1, parts.length);
  const p = o.p ?? 1;
  // each part's progress: its own p, or its turn within the machine's (lines first, then the fills together)
  const phase = (P) => {
    if (P.part.p !== undefined) {
      const q = clamp01(P.part.p);
      return { line: span(q, 0, 0.6), fill: span(q, 0.6, 1) };
    }
    if (p >= 1) return { line: 1, fill: 1 };
    return { line: span(p, (0.6 * P.index) / n, (0.6 * (P.index + 1)) / n), fill: span(p, 0.6, 1) };
  };
  // one cue a part (a container holding others comes twice in the order: its far half, then its near half)
  for (const P of order) if (P.half !== 'front' && (P.part.p !== undefined || o.p !== undefined)) kit.cue('brush', phase(P).line, `${key}:${P.id}`);
  kit.raw((ctx, haze) => {
    const alpha = haze?.alpha ?? 1;
    const line = lineFor(kit, o.weight ?? 1);
    const ink = tint(kit.tokens, o.color, kit.tokens.ink);
    const gap = Math.max(3, h / 150);
    const later = [];
    const edges = (f, tone, weight = 1) => {
      ctx.strokeStyle = ink;
      for (const l of f.lines) {
        ctx.globalAlpha = alpha * tone;
        ctx.lineWidth = (l.heavy ? line * 1.35 : line * 0.7) * weight;
        ctx.beginPath();
        ctx.moveTo(l.a[0], l.a[1]);
        ctx.lineTo(l.b[0], l.b[1]);
        ctx.stroke();
      }
    };
    const hiddenEdges = (P, tone) => {
      ctx.save();
      ctx.strokeStyle = ink;
      ctx.globalAlpha = alpha * tone;
      ctx.lineWidth = line * 0.55;
      ctx.setLineDash([line * 3, line * 2.2]);
      ctx.beginPath();
      for (const f of P.faces) for (const l of f.hidden) {
        ctx.moveTo(l.a[0], l.a[1]);
        ctx.lineTo(l.b[0], l.b[1]);
      }
      ctx.stroke();
      ctx.restore();
    };
    // the pen draws a part from left to right: a sweep that its lines are clipped to
    const sweep = (P, k) => {
      if (k >= 1) return;
      const pad = line * 3;
      ctx.beginPath();
      ctx.rect(P.rect.x0 - pad, P.rect.y0 - pad, (P.rect.x1 - P.rect.x0 + 2 * pad) * k, P.rect.y1 - P.rect.y0 + 2 * pad);
      ctx.clip();
    };
    for (const P of order) {
      const ph = phase(P);
      if (ph.line <= 0) continue;
      const base = tint(kit.tokens, P.part.tint, kit.tokens.white ?? '#ffffff');
      ctx.save();
      sweep(P, ph.line);
      if (P.part.ghost) {
        // seen through: its far edges dashed under what it holds, its near ones drawn after everything
        hiddenEdges(P, 0.45 * Math.max(ph.fill, 0.4));
        later.push({ P, ph, base });
        ctx.restore();
        continue;
      }
      for (const f of P.faces) {
        if (!f.front) continue;
        if (ph.fill > 0) {
          ctx.globalAlpha = alpha * ph.fill;
          ctx.fillStyle = faceFill(f, base, kit.tokens);
          polygon(ctx, f.screen);
          ctx.fill();
          if (f.kind === 'section') lining(ctx, f.screen, gap, mix(ink, base, 0.2), line * 0.45);
        }
        edges(f, 1);
      }
      ctx.restore();
    }
    // hidden edges, dashed, over everything solid
    for (const P of order) if (!P.part.ghost && (P.part.hidden ?? o.hidden) && phase(P).fill > 0) hiddenEdges(P, 0.5 * phase(P).fill);
    for (const { P, ph, base } of later) {
      ctx.save();
      sweep(P, ph.line);
      for (const f of P.faces) {
        if (!f.front) continue;
        ctx.globalAlpha = alpha * 0.12 * ph.fill;
        ctx.fillStyle = faceFill(f, base, kit.tokens);
        polygon(ctx, f.screen);
        ctx.fill();
        edges(f, 0.75, 0.85);
      }
      ctx.restore();
    }
  }, { z });
  const find = (id) => parts.find((q) => q.id === id);
  return {
    view,
    /** Where a scene point lands in the frame. */
    at(p3) {
      const [x, y] = view.project(p3);
      return { x, y };
    },
    /** Where a point of a part (its own coordinates, [0, 0, 0] its centre) lands, as far as it has come apart. */
    of(id, local = [0, 0, 0]) {
      const part = find(id);
      if (!part) throw new Error(`kit.machine: there is no part '${id}'`);
      const [x, y] = view.project(placePoint(part, local, part.explodeP ?? explode));
      return { x, y };
    },
  };
}

/** A callout: a numbered balloon (or the words alone) with a leader line to what it names. */
export function callout(kit, o = {}) {
  const { key, x = kit.size.w / 2, y = kit.size.h / 2, text = '', to, n, p = 1, z = 1, align = 'left', end = 'dot' } = o;
  if (!key) throw new Error('kit.callout needs a key');
  const size = o.size ?? kit.size.h * 0.036;
  const line = lineFor(kit, 0.6);
  const balloon = n !== undefined;
  const r = size * 0.82;
  if (to) {
    const [tx, ty] = pt(to);
    const ang = Math.atan2(ty - y, tx - x);
    const [ax, ay] = balloon ? [x + Math.cos(ang) * r, y + Math.sin(ang) * r] : [x + (align === 'left' ? -size * 0.4 : align === 'right' ? size * 0.4 : 0), y];
    const lp = p < 1 ? span(p, 0, 0.45) : 1;
    kit.stroke([[ax, ay], [tx, ty]], { key: `${key}:leader`, width: line, z, progress: lp < 1 ? lp : undefined, sound: QUIET });
    if (lp >= 1 && end === 'dot') kit.mark('dot', { key: `${key}:end`, x: tx, y: ty, r: line * 2, z, sound: QUIET });
    if (lp >= 1 && end === 'arrow') {
      kit.raw((ctx, haze) => {
        ctx.globalAlpha = haze?.alpha ?? 1;
        arrowhead(ctx, tx, ty, Math.atan2(ty - ay, tx - ax), size * 0.55, kit.tokens.ink);
      }, { z });
    }
  }
  if (balloon) {
    const bp = p < 1 ? span(p, 0.35, 0.6) : 1;
    kit.stroke(ring(x, y, r, r, { n: 32, turns: 1.02 }), { key: `${key}:balloon`, width: line * 1.5, z, progress: bp < 1 ? bp : undefined, sound: QUIET });
    if (bp > 0) kit.text(`${key}:n`, String(n), { x, y, size: size * 0.92, role: 'label', align: 'center', z, weight: 600 });
    if (text) {
      const right = align === 'right';
      kit.text(`${key}:text`, text, { x: x + (right ? -1 : 1) * (r + size * 0.4), y, size, role: 'label', align: right ? 'right' : 'left', z, reveal: p < 1 ? 'write' : undefined, p: p < 1 ? span(p, 0.55, 1) : undefined });
    }
    return;
  }
  kit.text(`${key}:text`, text, { x, y, size, role: 'label', align, z, reveal: p < 1 ? 'write' : undefined, p: p < 1 ? span(p, 0.4, 1) : undefined });
}

/** A dimension: extension lines, a dimension line with an arrowhead at each end, and the measure written on it. */
export function dimension(kit, o = {}) {
  const { key, from, to, text = '', p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.dimension needs a key');
  if (!from || !to) throw new Error('kit.dimension needs from and to');
  const [ax, ay] = pt(from);
  const [bx, by] = pt(to);
  const off = o.offset ?? kit.size.h * 0.06;
  const ang = Math.atan2(by - ay, bx - ax);
  const [nx, ny] = [-Math.sin(ang), Math.cos(ang)];
  const line = lineFor(kit, 0.5);
  const size = o.size ?? kit.size.h * 0.032;
  const gap = line * 3;
  const ext = line * 6;
  const sign = Math.sign(off) || 1;
  const [a1, b1] = [[ax + nx * off, ay + ny * off], [bx + nx * off, by + ny * off]];
  const color = o.color ?? 'ink2';
  for (const [i, [px, py]] of [[ax, ay], [bx, by]].entries()) {
    kit.stroke([[px + nx * gap * sign, py + ny * gap * sign], [px + nx * (off + ext * sign), py + ny * (off + ext * sign)]], { key: `${key}:ext${i}`, width: line, z, color, progress: prog(p, 0, 0.3), sound: i ? QUIET : undefined });
  }
  // the dimension line grows from its middle out to both ends
  const dp = p < 1 ? span(p, 0.3, 0.7) : 1;
  if (dp > 0) {
    const [mx, my] = [(a1[0] + b1[0]) / 2, (a1[1] + b1[1]) / 2];
    kit.stroke([[mx + (a1[0] - mx) * dp, my + (a1[1] - my) * dp], [mx + (b1[0] - mx) * dp, my + (b1[1] - my) * dp]], { key: `${key}:line`, width: line, z, color, sound: QUIET });
  }
  if (dp >= 1) {
    kit.raw((ctx, haze) => {
      ctx.globalAlpha = haze?.alpha ?? 1;
      const c = tint(kit.tokens, color, kit.tokens.ink);
      arrowhead(ctx, a1[0], a1[1], ang + Math.PI, size * 0.5, c);
      arrowhead(ctx, b1[0], b1[1], ang, size * 0.5, c);
    }, { z });
  }
  if (text) {
    const up = ang > Math.PI / 2 || ang < -Math.PI / 2 ? ang + Math.PI : ang;
    // the words sit on the side of the line away from the object
    const tx = (a1[0] + b1[0]) / 2 + nx * size * 0.75 * sign;
    const ty = (a1[1] + b1[1]) / 2 + ny * size * 0.75 * sign;
    kit.text(`${key}:text`, text, { x: tx, y: ty, size, role: 'label', align: 'center', z, rotate: Math.abs(up) < 0.01 ? undefined : up, color: kit.tokens[color] ?? color, reveal: p < 1 ? 'write' : undefined, p: p < 1 ? span(p, 0.6, 1) : undefined });
  }
}

/** A flow along a path (air, fuel, water, current): a pale channel drawn in as p goes, chevrons running along it. */
export function flow(kit, o = {}) {
  const { key, path = [], t = 0, p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.flow needs a key');
  if (o.p !== undefined) kit.cue('flow', p, `${key}:flow`);
  if (p <= 0 || path.length < 2) return;
  const color = tint(kit.tokens, o.color, kit.tokens.flow ?? kit.tokens.accent);
  const width = o.width ?? lineFor(kit, 2.4);
  kit.raw((ctx, haze) => {
    const alpha = haze?.alpha ?? 1;
    const whole = resample(path.map(pt), Math.max(2, width));
    const pts = partial(whole, p);
    if (pts.length < 2) return;
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalAlpha = 0.26 * alpha;
    ctx.lineWidth = width * 2.4;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (const [x, y] of pts.slice(1)) ctx.lineTo(x, y);
    ctx.stroke();
    ctx.globalAlpha = 0.9 * alpha;
    ctx.lineWidth = width * 0.35;
    ctx.stroke();
    // the chevrons, moving along at `speed` scene units a second
    const gap = o.gap ?? width * 7;
    const speed = o.speed ?? width * 14;
    const lens = [0];
    for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const total = lens.at(-1);
    let j = 1;
    const s0 = (((t * speed) % gap) + gap) % gap;
    for (let s = s0; s < total - width; s += gap) {
      while (j < pts.length - 1 && lens[j] < s) j++;
      const [x0, y0] = pts[j - 1];
      const [x1, y1] = pts[j];
      const seg = lens[j] - lens[j - 1] || 1;
      const k = (s - lens[j - 1]) / seg;
      const [x, y] = [x0 + (x1 - x0) * k, y0 + (y1 - y0) * k];
      const ang = Math.atan2(y1 - y0, x1 - x0);
      const c = width * 0.9;
      ctx.lineWidth = width * 0.45;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(ang + 2.4) * c, y + Math.sin(ang + 2.4) * c);
      ctx.lineTo(x, y);
      ctx.lineTo(x + Math.cos(ang - 2.4) * c, y + Math.sin(ang - 2.4) * c);
      ctx.stroke();
    }
  }, { z });
}

/** A detail circle, dash-dot, with its letter in a small box: the part a detail view will enlarge. */
export function detail(kit, o = {}) {
  const { key, x = kit.size.w / 2, y = kit.size.h / 2, r = kit.size.h * 0.1, label = 'A', p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.detail needs a key');
  const line = lineFor(kit, 0.7);
  kit.stroke(ring(x, y, r, r, { n: 48 }), { key: `${key}:ring`, width: line, z, color: o.color ?? 'accent', dash: [line * 8, line * 2.5, line * 1, line * 2.5], progress: prog(p, 0, 0.6) });
  if (p >= 0.6) {
    const size = o.size ?? kit.size.h * 0.034;
    const [lx, ly] = [x + r * 0.78 + size * 0.7, y - r * 0.78 - size * 0.7];
    const b = size * 0.62;
    kit.raw((ctx, haze) => {
      ctx.globalAlpha = haze?.alpha ?? 1;
      ctx.fillStyle = kit.tokens.paper;
      ctx.fillRect(lx - b, ly - b, b * 2, b * 2);
    }, { z });
    kit.stroke([[lx - b, ly - b], [lx + b, ly - b], [lx + b, ly + b], [lx - b, ly + b], [lx - b, ly - b]], { key: `${key}:box`, width: line, z, color: o.color ?? 'accent', sound: QUIET });
    kit.text(`${key}:label`, label, { x: lx, y: ly, size, role: 'label', align: 'center', z, weight: 600, color: kit.tokens.ink });
  }
}

/** A coil spring between two points. */
export function spring(kit, o = {}) {
  const { key, from, to, coils = 8, p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.spring needs a key');
  const [ax, ay] = pt(from);
  const [bx, by] = pt(to);
  const len = Math.hypot(bx - ax, by - ay) || 1;
  const r = o.r ?? len * 0.08;
  const [ux, uy] = [(bx - ax) / len, (by - ay) / len];
  const pts = [[ax, ay]];
  const m = coils * 2;
  for (let i = 0; i <= m; i++) {
    const u = 0.08 + (0.84 * i) / m;
    const side = i === 0 || i === m ? 0 : i % 2 ? 1 : -1;
    pts.push([ax + ux * len * u - uy * r * side, ay + uy * len * u + ux * r * side]);
  }
  pts.push([bx, by]);
  kit.stroke(pts, { key: `${key}:coil`, width: lineFor(kit, 0.9), z, color: o.color, progress: prog(p, 0, 1) });
}

/** The drawing's title block: a ruled box with the title, a line under it, and the sheet's number. */
export function titleBlock(kit, o = {}) {
  const { key, title = '', sub = '', n = '', p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.titleBlock needs a key');
  const s = kit.safe;
  const W = o.w ?? Math.min(s.w * 0.5, kit.size.h * 0.82);
  const H = W * 0.24;
  const x = o.x ?? s.x;
  const y = o.y ?? s.y;
  const line = lineFor(kit, 0.8);
  const bp = prog(p, 0, 0.4);
  kit.stroke([[x, y], [x + W, y], [x + W, y + H], [x, y + H], [x, y]], { key: `${key}:frame`, width: line * 1.4, z, progress: bp });
  kit.stroke([[x, y + H * 0.64], [x + W * 0.8, y + H * 0.64]], { key: `${key}:rule`, width: line * 0.7, z, progress: bp, sound: QUIET });
  kit.stroke([[x + W * 0.8, y], [x + W * 0.8, y + H]], { key: `${key}:cell`, width: line * 0.7, z, progress: bp, sound: QUIET });
  const tp = p < 1 ? span(p, 0.35, 1) : undefined;
  kit.text(`${key}:title`, title, { x: x + W * 0.04, y: y + H * 0.33, size: H * 0.38, role: 'title', align: 'left', z, maxWidth: W * 0.74, reveal: tp !== undefined ? 'write' : undefined, p: tp });
  if (sub) kit.text(`${key}:sub`, sub, { x: x + W * 0.04, y: y + H * 0.82, size: H * 0.2, role: 'label', align: 'left', z, color: kit.tokens.ink2, maxWidth: W * 0.74, reveal: tp !== undefined ? 'write' : undefined, p: tp });
  if (n !== '') kit.text(`${key}:n`, String(n), { x: x + W * 0.9, y: y + H * 0.5, size: H * 0.36, role: 'label', align: 'center', z, weight: 600 });
}
