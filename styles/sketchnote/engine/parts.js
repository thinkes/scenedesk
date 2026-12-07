// The sketchnote's own calls: everything draws through the kit, so the camera, depth, sound events and the checks
// see it like any other mark. Every call needs a key (the wobble of its lines and its sound are named by it).
//
//   kit.box({ key, x, y, w, h, kind, title, size, tint, shadow, p, color, z })  a container on the page; returns its inside
//       kind     box | round | cloud | circle | tag        tint  highlight | accent | shade (a wash inside)
//       x, y     the top-left corner                       p     outline 0 → 0.55, shadow and tint, then the title
//   kit.banner({ key, x, y, w, h, text, size, fill, p })  a ribbon across a heading; (x, y) its centre
//   kit.bullets({ key, x, y, items, size, gap, marker, p, color })  a list written item by item; marker dot | check |
//       arrow | number | star; (x, y) the first marker
//   kit.number({ key, x, y, n, r, fill, p })             a circled number
//   kit.connect({ key, from, to, bend, gap, dashed, p, color })  an arrow between two points or two boxes
//   kit.divider({ key, x, y, w, kind: line | dots | wave, p })
//   kit.person({ key, x, y, h, pose, mood, facing, tint, p })  a star person standing on y; pose stand | cheer | point | wave | shrug
//   kit.icon(name, { key, x, y, size, p, color, tint })  see ICON_NAMES
import { box as boxPoints, curve, ring } from '../../../engine/runtime/lines.js';
import { ICON_NAMES, ICONS } from './icons.js';
import { PEN } from './pen.js';

// A drawn thing sounds once, when it starts; its other strokes name a sound no cue plays.
const QUIET = 'pen';
const clamp01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);
const span = (p, a, b) => clamp01((p - a) / (b - a));
const prog = (p, a, b) => (p < 1 ? span(p, a, b) : undefined);
/** The pen's width for a frame: thicker on a big frame, never thinner than three pixels. */
const penFor = (kit, scale = 1) => Math.max(3, (PEN * kit.size.h * scale) / 1080);

function cloud(x, y, w, h) {
  const pts = [];
  const nx = Math.max(3, Math.round(w / (h * 0.42)));
  const ny = Math.max(2, Math.round(h / (h * 0.42)));
  const bump = (x0, y0, x1, y1, n, out) => {
    for (let i = 0; i < n; i++) {
      const ax = x0 + ((x1 - x0) * i) / n;
      const ay = y0 + ((y1 - y0) * i) / n;
      const bx = x0 + ((x1 - x0) * (i + 1)) / n;
      const by = y0 + ((y1 - y0) * (i + 1)) / n;
      const mx = (ax + bx) / 2 + out[0] * Math.hypot(bx - ax, by - ay) * 0.45;
      const my = (ay + by) / 2 + out[1] * Math.hypot(bx - ax, by - ay) * 0.45;
      pts.push(...curve([ax, ay], [mx, my], [bx, by], 6).slice(i === 0 && pts.length === 0 ? 0 : 1));
    }
  };
  bump(x, y, x + w, y, nx, [0, -1]);
  bump(x + w, y, x + w, y + h, ny, [1, 0]);
  bump(x + w, y + h, x, y + h, nx, [0, 1]);
  bump(x, y + h, x, y, ny, [-1, 0]);
  return pts;
}

/** The outline of a container, as a closed polyline. */
export function outline(kind, x, y, w, h) {
  switch (kind) {
    case 'round':
      return boxPoints(x, y, w, h, Math.min(w, h) * 0.18);
    case 'cloud':
      return cloud(x, y, w, h);
    case 'circle':
      return ring(x + w / 2, y + h / 2, w / 2, h / 2, { n: 40 });
    case 'tag':
      return [[x + h * 0.42, y], [x + w, y], [x + w, y + h], [x + h * 0.42, y + h], [x, y + h / 2], [x + h * 0.42, y]];
    default:
      return boxPoints(x, y, w, h);
  }
}

/** A container: its outline, a grey marker shadow down and to the right, a wash inside, and its title. */
export function box(kit, o = {}) {
  const { key, x = kit.size.w * 0.3, y = kit.size.h * 0.3, w = kit.size.w * 0.4, h = kit.size.h * 0.3, kind = 'box', p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.box needs a key');
  const pts = outline(kind, x, y, w, h);
  const width = o.width ?? penFor(kit);
  const titled = o.title !== undefined && o.title !== '';
  const lineEnd = titled ? 0.55 : 0.8;
  const shade = span(p, lineEnd, lineEnd + 0.15);
  if (shade > 0 && o.shadow !== false) {
    // the shadow, then the inside cleared of it: the box lifts off the page like a card
    const off = Math.max(4, Math.min(w, h) * 0.05);
    kit.path(pts.map(([px, py]) => [px + off, py + off]), { key: `${key}:shadow`, fill: true, color: kit.tokens.shade, z, alpha: shade });
    kit.raw((ctx) => {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (const [px, py] of pts.slice(1)) ctx.lineTo(px, py);
      ctx.closePath();
      ctx.fill();
    }, { z });
  }
  if (o.tint && shade > 0) kit.path(pts, { key: `${key}:tint`, fill: true, color: kit.tokens[o.tint] ?? o.tint, z, alpha: shade * (o.tint === 'highlight' ? 0.55 : o.tint === 'shade' ? 0.5 : 0.16) });
  kit.stroke(pts, { key: `${key}:line`, width, color: o.color ?? kit.tokens.ink, z, progress: prog(p, 0, lineEnd), tone: o.tone });
  const pad = Math.min(w, h) * 0.12;
  if (titled) {
    const size = o.size ?? Math.min(h * 0.32, kit.size.h * 0.06);
    kit.text(`${key}:title`, o.title, { x: x + w / 2, y: y + (o.titleAt === 'top' ? pad + size * 0.6 : h / 2), size, role: o.role ?? 'label', align: 'center', z, color: o.textColor, weight: o.weight ?? 600, maxWidth: w - 2 * pad, reveal: p < 1 ? 'write' : undefined, p: p < 1 ? span(p, 0.6, 1) : undefined });
  }
  return { x, y, w, h, inner: { x: x + pad, y: y + pad, w: w - 2 * pad, h: h - 2 * pad }, cx: x + w / 2, cy: y + h / 2 };
}

/** A ribbon banner across a heading, its tails folded behind it. (x, y) is its centre. */
export function banner(kit, o = {}) {
  const { key, x = kit.size.w / 2, y = kit.size.h * 0.15, p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.banner needs a key');
  const size = o.size ?? kit.size.h * 0.065;
  const text = String(o.text ?? '');
  const tw = text ? kit.measure(text, { size, role: 'title', weight: 700 })?.w ?? text.length * size * 0.5 : 0;
  const w = o.w ?? Math.max(tw + size * 2.2, kit.size.w * 0.2);
  const h = o.h ?? size * 1.7;
  const x0 = x - w / 2;
  const y0 = y - h / 2;
  const width = o.width ?? penFor(kit);
  const ink = kit.tokens.ink;
  const filled = o.fill ?? 'accent';
  const drop = h * 0.38;
  const out = h * 0.95;
  const tuck = h * 0.32;
  const notch = h * 0.34;
  const show = span(p, 0.25, 0.4);
  for (const side of [-1, 1]) {
    // the tail behind the band, notched at its end, and the fold where it turns under
    const edge = side < 0 ? x0 : x0 + w;
    const tail = [[edge - side * tuck, y0 + drop], [edge + side * out, y0 + drop], [edge + side * (out - notch), y0 + drop + h / 2], [edge + side * out, y0 + drop + h], [edge - side * tuck, y0 + drop + h], [edge - side * tuck, y0 + drop]];
    if (show > 0) kit.path(tail, { key: `${key}:tailfill${side}`, fill: true, color: kit.tokens.shade, z, alpha: show });
    kit.stroke(tail, { key: `${key}:tail${side}`, width, color: ink, z, progress: prog(p, 0.25, 0.4), sound: QUIET });
    if (show > 0) kit.path([[edge, y0 + h], [edge - side * tuck, y0 + h], [edge - side * tuck, y0 + h + drop]], { key: `${key}:fold${side}`, fill: true, color: kit.tokens.ink3, z, alpha: show });
  }
  const band = boxPoints(x0, y0, w, h);
  const fillColor = filled === 'paper' ? kit.tokens.paper : kit.tokens[filled] ?? filled;
  if (span(p, 0, 0.3) > 0) kit.path(band, { key: `${key}:fill`, fill: true, color: fillColor, z, alpha: span(p, 0, 0.3) });
  kit.stroke(band, { key: `${key}:band`, width, color: ink, z, progress: prog(p, 0, 0.3) });
  if (text) {
    const color = o.textColor ?? (filled === 'paper' || filled === 'highlight' ? ink : kit.tokens.paper);
    kit.text(`${key}:text`, text, { x, y, size, role: 'title', align: 'center', z, color, weight: 700, reveal: p < 1 ? 'write' : undefined, p: p < 1 ? span(p, 0.4, 1) : undefined });
  }
  return { x: x0, y: y0, w, h };
}

/** A circled number: an accent disc with the number in paper colour, or an ink ring. */
export function number(kit, o = {}) {
  const { key, x = kit.size.w / 2, y = kit.size.h / 2, n = 1, p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.number needs a key');
  const r = o.r ?? kit.size.h * 0.035;
  const fill = o.fill !== false;
  if (fill && p > 0) kit.mark('dot', { key: `${key}:disc`, x, y, r, color: o.color ?? kit.tokens.accent, z, p: p < 1 ? span(p, 0, 0.5) : undefined, sound: 'tap' });
  else kit.stroke(ring(x, y, r, r, { n: 28 }), { key: `${key}:ring`, width: penFor(kit), color: o.color ?? kit.tokens.ink, z, progress: prog(p, 0, 0.5), wobble: 0 });
  if (p > 0.3) kit.text(`${key}:n`, String(n), { x, y: y + r * 0.04, size: r * 1.3, role: 'label', align: 'center', z, weight: 700, color: fill ? kit.tokens.paper : kit.tokens.ink, alpha: span(p, 0.3, 0.6) });
  return { x, y, r };
}

const MARKERS = ['dot', 'check', 'arrow', 'number', 'star'];

/** A list written item by item: a marker, then the words. Returns each item's line. */
export function bullets(kit, o = {}) {
  const { key, x = kit.size.w * 0.2, y = kit.size.h * 0.3, items = [], marker = 'dot', p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.bullets needs a key');
  if (!MARKERS.includes(marker)) throw new Error(`kit.bullets: marker must be one of ${MARKERS.join(', ')}`);
  const size = o.size ?? kit.size.h * 0.05;
  const gap = o.gap ?? size * 1.6;
  const n = Math.max(1, items.length);
  const color = o.color ?? kit.tokens.ink;
  const lines = [];
  items.forEach((item, i) => {
    const a = i / n;
    const b = (i + 1) / n;
    const at = p < 1 ? span(p, a, b) : 1;
    const ly = y + i * gap;
    const mp = p < 1 ? span(at, 0, 0.18) : undefined;
    if (marker === 'dot') kit.mark('dot', { key: `${key}:m${i}`, x, y: ly, r: size * 0.14, color, z, p: mp, sound: 'tap' });
    else if (marker === 'number') number(kit, { key: `${key}:m${i}`, x, y: ly, n: i + 1, r: size * 0.42, z, p: mp ?? 1 });
    else if (marker === 'star') kit.mark('star', { key: `${key}:m${i}`, x, y: ly, r: size * 0.36, z, p: mp, width: penFor(kit, 0.7), sound: 'tap' });
    else if (marker === 'check') kit.stroke([[x - size * 0.3, ly], [x - size * 0.08, ly + size * 0.24], [x + size * 0.32, ly - size * 0.3]], { key: `${key}:m${i}`, width: penFor(kit), color: kit.tokens.accent, z, progress: mp, sound: 'tap' });
    else kit.stroke([[x - size * 0.3, ly], [x + size * 0.28, ly], [x + size * 0.08, ly - size * 0.2], [x + size * 0.28, ly], [x + size * 0.08, ly + size * 0.2]], { key: `${key}:m${i}`, width: penFor(kit), color, z, progress: mp, sound: 'tap' });
    if (at > 0 || p >= 1) {
      kit.text(`${key}:t${i}`, item, { x: x + size * 0.75, y: ly, size, role: 'label', align: 'left', z, color: o.textColor, reveal: p < 1 ? 'write' : undefined, p: p < 1 ? span(at, 0.2, 1) : undefined });
    }
    lines.push({ x, y: ly });
  });
  return lines;
}

// Where the line from a box's centre toward (tx, ty) leaves the box, `gap` beyond its edge.
function leave(b, tx, ty, gap) {
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  const dx = tx - cx;
  const dy = ty - cy;
  const k = Math.min(Math.abs(dx) > 1e-9 ? b.w / 2 / Math.abs(dx) : Infinity, Math.abs(dy) > 1e-9 ? b.h / 2 / Math.abs(dy) : Infinity);
  const len = Math.hypot(dx, dy) || 1;
  return [cx + dx * k + (dx / len) * gap, cy + dy * k + (dy / len) * gap];
}

/** An arrow between two points ({ x, y }) or two boxes ({ x, y, w, h }), leaving a gap at each end. */
export function connect(kit, o = {}) {
  const { key, from, to, p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.connect needs a key');
  if (!from || !to) throw new Error('kit.connect needs from and to');
  const gap = o.gap ?? kit.size.h * 0.02;
  const centre = (q) => (q.w !== undefined ? [q.x + q.w / 2, q.y + q.h / 2] : [q.x, q.y]);
  const [tx, ty] = centre(to);
  const [fx, fy] = centre(from);
  const [x, y] = from.w !== undefined ? leave(from, tx, ty, gap) : [fx, fy];
  const [x2, y2] = to.w !== undefined ? leave(to, fx, fy, gap) : [tx, ty];
  kit.mark('arrow', { key, x, y, x2, y2, bend: o.bend ?? 0.15, dashed: o.dashed, color: o.color, z, p: p < 1 ? p : undefined, width: penFor(kit, 1.1) });
  return { x, y, x2, y2 };
}

/** A line across the page between parts of it. */
export function divider(kit, o = {}) {
  const { key, x = kit.size.w * 0.1, y = kit.size.h / 2, w = kit.size.w * 0.8, kind = 'line', p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.divider needs a key');
  const width = penFor(kit, 0.8);
  if (kind === 'dots') {
    const n = Math.max(3, Math.round(w / (kit.size.h * 0.03)));
    for (let i = 0; i < n; i++) {
      const dp = p < 1 ? span(p, i / n, (i + 1) / n) : 1;
      if (dp > 0) kit.mark('dot', { key: `${key}:${i}`, x: x + (w * (i + 0.5)) / n, y, r: width * 0.8, color: kit.tokens.ink3, z, sound: i === 0 ? undefined : QUIET });
    }
    return;
  }
  const pts = [];
  const n = 40;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    pts.push([x + w * u, y + (kind === 'wave' ? Math.sin(u * Math.PI * 2 * Math.max(2, w / (kit.size.h * 0.12))) * kit.size.h * 0.008 : 0)]);
  }
  kit.stroke(pts, { key, width, color: o.color ?? kit.tokens.ink3, z, progress: prog(p, 0, 1) });
}

const POSES = {
  stand: { hands: [[-0.42, -0.36], [0.42, -0.36]], pits: [[-0.12, -0.5], [0.12, -0.5]] },
  cheer: { hands: [[-0.4, -1.02], [0.4, -1.02]], pits: [[-0.1, -0.54], [0.1, -0.54]] },
  point: { hands: [[-0.34, -0.3], [0.62, -0.62]], pits: [[-0.12, -0.5], [0.12, -0.52]] },
  wave: { hands: [[-0.42, -0.36], [0.46, -0.98]], pits: [[-0.12, -0.5], [0.1, -0.54]] },
  shrug: { hands: [[-0.5, -0.66], [0.5, -0.66]], pits: [[-0.12, -0.5], [0.12, -0.5]] },
};
const MOUTHS = {
  happy: [[-0.4, 0.25], [-0.2, 0.45], [0, 0.52], [0.2, 0.45], [0.4, 0.25]],
  neutral: [[-0.3, 0.38], [0.3, 0.38]],
  sad: [[-0.36, 0.52], [-0.18, 0.38], [0, 0.34], [0.18, 0.38], [0.36, 0.52]],
  surprised: ring(0, 0.4, 0.14, 0.18, { n: 12 }),
};

/** A star person: a head and a body in one outline, arms and legs its five points, filled with a tint. */
export function person(kit, o = {}) {
  const { key, x = kit.size.w / 2, y = kit.size.h * 0.8, h = kit.size.h * 0.4, pose = 'stand', mood = 'happy', facing = 1, p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.person needs a key');
  const spec = POSES[pose];
  if (!spec) throw new Error(`kit.person: pose must be one of ${Object.keys(POSES).join(', ')}`);
  const at = ([u, v]) => [x + u * h * facing, y + v * h];
  const [lh, rh] = spec.hands;
  const [lp, rp] = spec.pits;
  const body = [[0, -0.7], rh, rp, [0.26, 0], [0, -0.24], [-0.26, 0], lp, lh, [0, -0.7]].map(at);
  const r = h * 0.13;
  const head = at([0, -0.84]);
  const width = o.width ?? Math.max(3, h * 0.016);
  const tint = o.tint ?? 'accent';
  if (span(p, 0.3, 0.75) > 0) kit.path(body, { key: `${key}:fill`, fill: true, color: kit.tokens[tint] ?? tint, z, alpha: span(p, 0.6, 0.8) * (tint === 'highlight' ? 0.85 : 0.9) });
  kit.stroke(ring(head[0], head[1], r, r, { n: 28 }), { key: `${key}:head`, width, color: kit.tokens.ink, z, progress: prog(p, 0, 0.3), wobble: 0 });
  kit.stroke(body, { key: `${key}:body`, width, color: kit.tokens.ink, z, progress: prog(p, 0.3, 0.6), sound: QUIET });
  if (p > 0.6) {
    const face = ([u, v]) => [head[0] + u * r + facing * r * 0.1, head[1] + v * r];
    const tone = span(p, 0.6, 0.8);
    for (const s of [-1, 1]) {
      const [ex, ey] = face([s * 0.36, -0.12]);
      kit.mark('dot', { key: `${key}:eye${s}`, x: ex, y: ey, r: r * 0.09, color: kit.tokens.ink, z, tone, sound: QUIET });
    }
    kit.stroke((MOUTHS[mood] ?? MOUTHS.neutral).map(face), { key: `${key}:mouth`, width: width * 0.8, color: kit.tokens.ink, z, tone, wobble: 0, sound: QUIET });
  }
  if (o.label) kit.text(`${key}:label`, o.label, { x, y: y + h * 0.12, size: o.labelSize ?? h * 0.11, role: 'label', align: 'center', z, reveal: p < 1 ? 'write' : undefined, p: p < 1 ? span(p, 0.8, 1) : undefined });
  return { x, y, h, head: { x: head[0], y: head[1] }, hand: { x: at(rh)[0], y: at(rh)[1] }, r };
}

/** A small drawing of a thing: its lines, then its tints under them, then its rays. */
export function icon(kit, name, o = {}) {
  const make = ICONS[name];
  if (!make) throw new Error(`kit.icon: there is no icon '${name}' (${ICON_NAMES.join(', ')})`);
  const { key, x = kit.size.w / 2, y = kit.size.h / 2, size = kit.size.h * 0.14, p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.icon needs a key');
  const spec = make();
  const s = size / 2;
  const at = ([u, v]) => [x + u * s, y + v * s];
  const width = o.width ?? Math.max(3, size * 0.045);
  const color = o.color ?? kit.tokens.ink;
  const n = spec.strokes.length;
  const tinted = span(p, 0.7, 0.9);
  if (tinted > 0 && o.tint !== false) {
    for (const [i, f] of (spec.fills ?? []).entries()) {
      const token = o.tint && f.tint !== 'shade' ? o.tint : f.tint;
      kit.path(f.pts.map(at), { key: `${key}:fill${i}`, fill: true, color: kit.tokens[token] ?? token, z, alpha: tinted * (token === 'shade' ? 0.6 : token === 'highlight' ? 0.85 : 0.8) });
    }
  }
  spec.strokes.forEach((pts, i) => {
    kit.stroke(pts.map(at), { key: `${key}:${i}`, width, color, z, tone: o.tone, progress: prog(p, (i / n) * 0.7, ((i + 1) / n) * 0.7), sound: i === 0 ? undefined : QUIET });
  });
  for (const [i, d] of (spec.dots ?? []).entries()) {
    if (p > 0.6) kit.mark('dot', { key: `${key}:dot${i}`, x: at(d)[0], y: at(d)[1], r: width * 0.8, color, z, sound: QUIET });
  }
  if (spec.rays && p >= 1) {
    for (const [i, [u, v]] of spec.rays.entries()) {
      const len = 0.22;
      const d = Math.hypot(u, v) || 1;
      kit.stroke([at([u, v]), at([u + (u / d) * len, v + (v / d) * len])], { key: `${key}:ray${i}`, width, color: kit.tokens.accent, z, wobble: 0 });
    }
  }
  if (spec.mark && p > 0.7) kit.text(`${key}:mark`, spec.mark, { x, y, size: size * 0.6, role: 'label', color, z, weight: 700 });
  return { x, y, size };
}
