// The coloured-pencil style's own calls, for nature, life, the body and the Earth. Everything draws through the
// kit: graphite outlines first, then colour laid in hatching as `p` (or `colour`) goes, the way a naturalist colours
// a drawing as they explain it. Every call needs a key; colours are tokens (leaf, water, earth …) or colour strings.
//
//   kit.colour({ key, shape, color, angle, gap, p, cross, sound })  hatching inside a shape: points, { x, y, rx, ry }, { x, y, w, h }
//   kit.strata({ key, x, y, w, h, layers, p, labels })       a cross-section: layers [{ h, color, label, texture }] from the top
//       texture  rock | soil | sand | water | magma | cells | plain;  p outlines (to 0.3), then colours layer by layer
//   kit.plant({ key, x, y, h, kind, grow, roots, color, bloom, sound })  sprout | flower | tree, growing from (x, y) as grow goes 0 → 1
//   kit.leaf({ key, x, y, size, angle, color, p, sound })     a leaf, its veins, then its colour
//   kit.cell({ key, x, y, r, kind, p })                       an animal or plant cell, cut open
//   kit.cycle({ key, x, y, r, n, p, color })                  n arrows chasing round a circle: a cycle
//   kit.note({ key, x, y, text, to, p, size, align })         a field-guide label, its leader line to `to`
//   kit.stipple({ key, x, y, w, h, n, r, color, p, sound })   keyed dots in a box: grains, seeds, molecules
//   kit.sun({ key, x, y, r, p }), kit.cloud({ key, x, y, w, rain, p }), kit.water({ key, x, y, w, h, t, p })
//
// A drawn thing sounds once: a plant as it starts to grow, a leaf or a patch as its colour starts, a stipple as its
// first dot lands. `sound: null` keeps a thing quiet (all its parts) when another sound carries the moment: a count
// beside it, the arrow it illustrates.
import { curve, ring } from '../../../engine/runtime/lines.js';
import { rand } from '../../../engine/runtime/random.js';
import { bounds, hatch, tint } from './pencil.js';

const clamp01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);
const span = (p, a, b) => clamp01((p - a) / (b - a));
const prog = (p, a, b) => (p < 1 ? span(p, a, b) : undefined);
const QUIET = 'pen';
const lineFor = (kit, scale = 1) => Math.max(2, (3.2 * kit.size.h * scale) / 1080);
const gapFor = (kit) => Math.max(2, (6 * kit.size.h) / 1080);

/** Colour laid into a shape in hatching. The colouring sounds once, as it starts (`sound: null`: quiet). */
export function colour(kit, o = {}) {
  const { key, shape, p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.colour needs a key');
  if (!shape) throw new Error('kit.colour needs a shape: points, { x, y, rx, ry } or { x, y, w, h }');
  if (o.p !== undefined && o.sound !== null) kit.cue('colour', p, `${key}:colour`);
  if (p <= 0) return;
  kit.raw((ctx, haze) => hatch(ctx, shape, { color: o.color, angle: o.angle, gap: o.gap ?? gapFor(kit), p, alpha: o.alpha, cross: o.cross, key, haze, tone: o.tone }, kit.tokens), { z });
}

// A boundary across a cross-section, wavy and keyed.
function boundary(key, x, w, y, amp, n = 24) {
  return Array.from({ length: n + 1 }, (_, i) => [x + (w * i) / n, y + (amp ? Math.sin(i * 0.9 + rand('stratum', key) * 6) * amp * (0.6 + 0.4 * rand('stratum-a', key, i)) : 0)]);
}

function texture(kit, key, kind, band, z, alpha) {
  const { x, w, top, bottom } = band;
  const h = (bottom - top);
  const ink = kit.tokens.ink;
  if (kind === 'rock') {
    for (let i = 0; i < Math.round((w * h) / 9000); i++) {
      const cx = x + w * rand('rock', key, i);
      const cy = top + h * (0.15 + 0.7 * rand('rock-y', key, i));
      const r = Math.min(h * 0.18, 6 + 14 * rand('rock-r', key, i));
      const pts = Array.from({ length: 7 }, (_, j) => {
        const a = (j / 6) * Math.PI * 2;
        const rr = r * (0.7 + 0.3 * rand('rock-p', key, i, j));
        return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.7];
      });
      kit.stroke(pts, { key: `${key}:rock${i}`, width: lineFor(kit, 0.6), color: ink, tone: 0.6 * alpha, z, sound: QUIET, wobble: 0 });
    }
  } else if (kind === 'soil' || kind === 'sand') {
    const n = Math.round((w * h) / (kind === 'sand' ? 900 : 2200));
    for (let i = 0; i < n; i++) {
      kit.mark('dot', { key: `${key}:grain${i}`, x: x + w * rand('grain', key, i), y: top + h * (0.08 + 0.84 * rand('grain-y', key, i)), r: kind === 'sand' ? 1.4 : 1.4 + 2.6 * rand('grain-r', key, i), color: kind === 'sand' ? 'earth' : 'ink', tone: 0.45 * alpha, z, sound: QUIET });
    }
  } else if (kind === 'water') {
    for (let i = 0; i < Math.round((w * h) / 12000); i++) {
      const cx = x + w * rand('ripple', key, i);
      const cy = top + h * (0.15 + 0.7 * rand('ripple-y', key, i));
      const len = 20 + 30 * rand('ripple-l', key, i);
      kit.stroke(Array.from({ length: 7 }, (_, j) => [cx + (len * j) / 6, cy + Math.sin(j * 1.6) * 3]), { key: `${key}:ripple${i}`, width: lineFor(kit, 0.6), color: 'white', tone: 0.8 * alpha, z, sound: QUIET, wobble: 0 });
    }
  } else if (kind === 'magma') {
    for (let i = 0; i < Math.round((w * h) / 16000); i++) {
      const cx = x + w * rand('swirl', key, i);
      const cy = top + h * (0.2 + 0.6 * rand('swirl-y', key, i));
      const r = 8 + 16 * rand('swirl-r', key, i);
      kit.stroke(ring(cx, cy, r, r * 0.6, { turns: 0.8, n: 14 }), { key: `${key}:swirl${i}`, width: lineFor(kit, 0.7), color: 'sun', tone: 0.8 * alpha, z, sound: QUIET, wobble: 0 });
    }
  } else if (kind === 'cells') {
    for (let i = 0; i < Math.round((w * h) / 5000); i++) {
      const cx = x + w * rand('cell', key, i);
      const cy = top + h * (0.15 + 0.7 * rand('cell-y', key, i));
      const r = 8 + 6 * rand('cell-r', key, i);
      kit.stroke(ring(cx, cy, r * 1.4, r, { n: 14 }), { key: `${key}:cell${i}`, width: lineFor(kit, 0.6), color: ink, tone: 0.45 * alpha, z, sound: QUIET, wobble: 0 });
      kit.mark('dot', { key: `${key}:nuc${i}`, x: cx, y: cy, r: r * 0.3, color: 'ink', tone: 0.4 * alpha, z, sound: QUIET });
    }
  }
}

/** A cross-section: layers from the top down, outlined, then coloured one by one with their textures and labels. */
export function strata(kit, o = {}) {
  const { key, x = kit.size.w * 0.1, y = kit.size.h * 0.2, w = kit.size.w * 0.8, h = kit.size.h * 0.7, layers = [], p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.strata needs a key');
  const total = layers.reduce((a, l) => a + (l.h ?? 1), 0) || 1;
  const amp = o.wave ?? h * 0.02;
  const bands = [];
  let top = y;
  layers.forEach((layer, i) => {
    const lh = (h * (layer.h ?? 1)) / total;
    bands.push({ x, w, top, bottom: top + lh, layer, i });
    top += lh;
  });
  const lines = bands.map((b, i) => (i === 0 && o.flatTop !== false ? boundary(`${key}:top`, x, w, b.top, 0) : boundary(`${key}:b${i}`, x, w, b.top, amp)));
  lines.push(boundary(`${key}:bottom`, x, w, y + h, 0));
  const n = Math.max(1, bands.length);
  bands.forEach((b, i) => {
    const a = 0.3 + (0.7 * i) / n;
    const c = 0.3 + (0.7 * (i + 1)) / n;
    const cp = p < 1 ? span(p, a, c) : 1;
    const shape = [...lines[i], ...[...lines[i + 1]].reverse()];
    if (cp > 0) colour(kit, { key: `${key}:fill${i}`, shape, color: b.layer.color ?? 'earth', p: cp, angle: b.layer.angle ?? 20 + 25 * (i % 2), z });
    if (cp >= 1 && b.layer.texture) texture(kit, `${key}:tex${i}`, b.layer.texture, b, z, 1);
    if (b.layer.label && o.labels !== false) {
      const right = o.labels !== 'left';
      const ly = (b.top + b.bottom) / 2;
      note(kit, { key: `${key}:label${i}`, x: right ? x + w + kit.size.w * 0.03 : x - kit.size.w * 0.03, y: ly, text: b.layer.label, to: { x: right ? x + w * 0.94 : x + w * 0.06, y: ly }, align: right ? 'left' : 'right', p: p < 1 ? span(cp, 0.4, 1) : 1, z });
    }
  });
  lines.forEach((ln, i) => kit.stroke(ln, { key: `${key}:line${i}`, width: lineFor(kit), z, progress: prog(p, 0, 0.3), sound: i === 0 ? undefined : QUIET }));
  kit.stroke([[x, y], [x, y + h]], { key: `${key}:left`, width: lineFor(kit), z, progress: prog(p, 0, 0.3), sound: QUIET });
  kit.stroke([[x + w, y], [x + w, y + h]], { key: `${key}:right`, width: lineFor(kit), z, progress: prog(p, 0, 0.3), sound: QUIET });
  return bands.map((b) => ({ top: b.top, bottom: b.bottom, x: b.x, w: b.w }));
}

/** A field-guide label: the words, and a leader line from them to the thing, ending in a dot. */
export function note(kit, o = {}) {
  const { key, x = kit.size.w / 2, y = kit.size.h / 2, text = '', to, p = 1, z = 1, align = 'left' } = o;
  if (!key) throw new Error('kit.note needs a key');
  const size = o.size ?? kit.size.h * 0.042;
  if (to) {
    const sx = align === 'left' ? x - size * 0.3 : align === 'right' ? x + size * 0.3 : x;
    const sy = align === 'center' ? y + size * 0.8 : y;
    kit.stroke([[sx, sy], [to.x, to.y]], { key: `${key}:leader`, width: lineFor(kit, 0.55), z, progress: prog(p, 0, 0.4), tone: 0.85, sound: QUIET });
    if (p >= 0.4) kit.mark('dot', { key: `${key}:end`, x: to.x, y: to.y, r: lineFor(kit, 1.1), z, sound: QUIET });
  }
  kit.text(`${key}:text`, text, { x, y, size, role: 'label', align, z, color: o.color ? kit.tokens[o.color] ?? o.color : undefined, reveal: p < 1 ? 'write' : undefined, p: p < 1 ? span(p, 0.35, 1) : undefined });
}

/** A plant growing from (x, y): its stem, its leaves as it passes them, a flower or a crown, and its roots below. */
export function plant(kit, o = {}) {
  const { key, x = kit.size.w / 2, y = kit.size.h * 0.7, h = kit.size.h * 0.4, kind = 'flower', z = 1 } = o;
  if (!key) throw new Error('kit.plant needs a key');
  const g = clamp01(o.grow ?? o.p ?? 1);
  // quiet: no sound as it grows, and none from its leaves, bark or flower
  const quiet = o.sound === null ? { sound: null } : {};
  if ((o.grow !== undefined || o.p !== undefined) && o.sound !== null) kit.cue('brush', g, `${key}:grow`);
  if (g <= 0) return { x, y, h };
  const w = lineFor(kit);
  const leaf = o.color ?? 'leaf';
  // the roots, spreading under the ground
  const depth = (o.roots ?? 0.35) * h;
  if (depth > 0) {
    const roots = [[0, 1, 0], [-0.5, 0.75, 0.3], [0.55, 0.7, 0.25], [-0.25, 0.5, 0.55], [0.3, 0.45, 0.6]];
    roots.forEach(([dx, len, at], i) => {
      const rp = span(g, at * 0.5, 0.5 + at * 0.5);
      if (rp <= 0) return;
      const sx = x + dx * h * 0.06;
      const end = [x + dx * h * 0.4, y + depth * len];
      kit.stroke(curve([sx, y], [x + dx * h * 0.25, y + depth * len * 0.4], end, 10), { key: `${key}:root${i}`, width: w * (i === 0 ? 1.2 : 0.85), color: o.rootColor ?? 'ink2', z, progress: rp < 1 ? rp : undefined, sound: QUIET });
    });
  }
  if (kind === 'tree') {
    const th = h * 0.55 * span(g, 0, 0.5);
    const tw = h * 0.07;
    if (th > 1) {
      const trunk = [[x - tw / 2, y], [x - tw * 0.35, y - th], [x + tw * 0.35, y - th], [x + tw / 2, y]];
      colour(kit, { key: `${key}:bark`, shape: trunk, color: 'bark', angle: 80, p: span(g, 0.3, 0.6), z, ...quiet });
      kit.stroke([[x - tw / 2, y], [x - tw * 0.35, y - th]], { key: `${key}:trunk-l`, width: w, z, sound: QUIET });
      kit.stroke([[x + tw / 2, y], [x + tw * 0.35, y - th]], { key: `${key}:trunk-r`, width: w, z, sound: QUIET });
    }
    const cg = span(g, 0.45, 1);
    if (cg > 0) {
      const cr = h * 0.33 * (0.4 + 0.6 * cg);
      const cy = y - h * 0.62;
      const crown = Array.from({ length: 41 }, (_, i) => {
        const a = (i / 40) * Math.PI * 2;
        const bump = 1 + 0.12 * Math.sin(a * 7 + rand('crown', key) * 6);
        return [x + Math.cos(a) * cr * 1.15 * bump, cy + Math.sin(a) * cr * bump];
      });
      colour(kit, { key: `${key}:leaves`, shape: crown, color: leaf, p: span(g, 0.6, 1), z, ...quiet });
      kit.stroke(crown, { key: `${key}:crown`, width: w, z, progress: cg < 1 ? cg : undefined, sound: QUIET });
    }
    return { x, y, h, top: { x, y: y - h } };
  }
  // a stem that grows up, a little curved
  const sh = h * (kind === 'sprout' ? 0.5 : 1) * span(g, 0, 0.6);
  const stem = curve([x, y], [x + h * 0.06, y - sh * 0.5], [x - h * 0.02, y - sh], 12);
  if (sh > 1) kit.stroke(stem, { key: `${key}:stem`, width: w * 1.1, color: leaf, z, sound: QUIET });
  const leaves = kind === 'sprout' ? [[0.85, -1], [0.85, 1]] : [[0.3, -1], [0.5, 1], [0.7, -1]];
  leaves.forEach(([at, side], i) => {
    const lp = span(g, at * 0.6, at * 0.6 + 0.3);
    if (lp <= 0) return;
    const ly = y - h * (kind === 'sprout' ? 0.5 : 1) * at;
    leafShape(kit, { key: `${key}:leaf${i}`, x: x + side * h * 0.02, y: ly, size: h * (kind === 'sprout' ? 0.2 : 0.16) * (0.5 + 0.5 * lp), angle: side < 0 ? -150 : -30, color: leaf, p: lp, z, ...quiet });
  });
  if (kind === 'flower') {
    const fp = span(g, 0.7, 1);
    if (fp > 0) {
      const top = [x - h * 0.02, y - h];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const r = h * 0.07 * fp;
        colour(kit, { key: `${key}:petal${i}`, shape: { x: top[0] + Math.cos(a) * r * 1.2, y: top[1] + Math.sin(a) * r * 1.2, rx: r, ry: r * 0.6, rotate: a }, color: o.bloom ?? 'petal', p: 1, z, cross: false, ...quiet });
      }
      colour(kit, { key: `${key}:heart`, shape: { x: top[0], y: top[1], rx: h * 0.035 * fp, ry: h * 0.035 * fp }, color: 'sun', p: 1, z, ...quiet });
    }
  }
  return { x, y, h, top: { x: x - h * 0.02, y: y - h } };
}

/** A leaf: its outline, its midrib and veins, then its colour. */
export function leafShape(kit, o = {}) {
  const { key, x = kit.size.w / 2, y = kit.size.h / 2, size = kit.size.h * 0.2, angle = -30, p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.leaf needs a key');
  const a = (angle * Math.PI) / 180;
  const at = (u, v) => [x + (u * Math.cos(a) - v * Math.sin(a)) * size, y + (u * Math.sin(a) + v * Math.cos(a)) * size];
  const outline = [...Array.from({ length: 13 }, (_, i) => { const u = i / 12; return at(u, -Math.sin(u * Math.PI) * 0.32); }), ...Array.from({ length: 12 }, (_, i) => { const u = 1 - (i + 1) / 12; return at(u, Math.sin(u * Math.PI) * 0.32); })];
  colour(kit, { key: `${key}:green`, shape: outline, color: o.color ?? 'leaf', p: p < 1 ? span(p, 0.5, 1) : 1, angle: angle + 60, z, sound: o.sound });
  kit.stroke(outline, { key: `${key}:edge`, width: lineFor(kit, 0.8), z, progress: prog(p, 0, 0.5), sound: QUIET });
  if (p >= 0.5) {
    kit.stroke([at(0, 0), at(0.95, 0)], { key: `${key}:rib`, width: lineFor(kit, 0.6), z, tone: 0.8, sound: QUIET });
    for (let i = 1; i <= 3; i++) for (const s of [-1, 1]) kit.stroke([at(i * 0.22, 0), at(i * 0.22 + 0.12, s * 0.18)], { key: `${key}:vein${i}${s}`, width: lineFor(kit, 0.45), z, tone: 0.7, sound: QUIET });
  }
  return { x, y, tip: { x: at(1, 0)[0], y: at(1, 0)[1] } };
}

/** A cell cut open: its membrane (a wall for a plant), nucleus, and a few organelles, coloured as p goes. */
export function cell(kit, o = {}) {
  const { key, x = kit.size.w / 2, y = kit.size.h / 2, r = kit.size.h * 0.3, kind = 'animal', p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.cell needs a key');
  const w = lineFor(kit);
  const plantCell = kind === 'plant';
  const body = plantCell
    ? [[x - r * 1.2, y - r * 0.85], [x + r * 1.2, y - r * 0.9], [x + r * 1.25, y + r * 0.85], [x - r * 1.15, y + r * 0.9], [x - r * 1.2, y - r * 0.85]]
    : Array.from({ length: 41 }, (_, i) => { const a = (i / 40) * Math.PI * 2; const k = 1 + 0.06 * Math.sin(a * 3 + rand('cell', key) * 6); return [x + Math.cos(a) * r * 1.2 * k, y + Math.sin(a) * r * k]; });
  colour(kit, { key: `${key}:cytoplasm`, shape: body, color: plantCell ? 'moss' : 'flesh', p: span(p, 0.3, 0.55), alpha: 0.4, z });
  kit.stroke(body, { key: `${key}:membrane`, width: w * (plantCell ? 1.8 : 1.1), color: plantCell ? 'leaf' : undefined, z, progress: prog(p, 0, 0.3) });
  const nuc = { x: x - r * 0.25, y: y - r * 0.1, rx: r * 0.32, ry: r * 0.28 };
  colour(kit, { key: `${key}:nucleus`, shape: nuc, color: 'violet', p: span(p, 0.45, 0.65), z });
  kit.stroke(ring(nuc.x, nuc.y, nuc.rx, nuc.ry, { n: 24 }), { key: `${key}:nuc`, width: w, z, progress: prog(p, 0.3, 0.45), sound: QUIET });
  kit.mark('dot', { key: `${key}:nucleolus`, x: nuc.x + r * 0.05, y: nuc.y, r: r * 0.08, color: 'ink', z, sound: QUIET, p: p < 1 ? span(p, 0.6, 0.7) : undefined });
  const parts = plantCell ? [[0.55, -0.4, 'leaf'], [0.65, 0.35, 'leaf'], [-0.6, 0.5, 'leaf']] : [[0.55, -0.35, 'magma'], [0.6, 0.4, 'magma'], [-0.55, 0.5, 'magma']];
  parts.forEach(([u, v, c], i) => {
    const pp = span(p, 0.6 + i * 0.1, 0.75 + i * 0.1);
    if (pp <= 0) return;
    const shape = { x: x + u * r, y: y + v * r, rx: r * 0.2, ry: r * 0.1, rotate: 0.5 * (i - 1) };
    colour(kit, { key: `${key}:organelle${i}`, shape, color: c, p: pp, z, cross: false });
    kit.stroke(ring(shape.x, shape.y, shape.rx, shape.ry, { n: 16 }), { key: `${key}:org${i}`, width: w * 0.7, z, sound: QUIET });
  });
  if (plantCell && p > 0.5) colour(kit, { key: `${key}:vacuole`, shape: { x: x + r * 0.2, y: y + r * 0.2, rx: r * 0.35, ry: r * 0.3 }, color: 'water', alpha: 0.35, p: span(p, 0.5, 0.8), z });
  return { x, y, r, nucleus: { x: nuc.x, y: nuc.y } };
}

/** Arrows chasing each other round a circle: a cycle. */
export function cycle(kit, o = {}) {
  const { key, x = kit.size.w / 2, y = kit.size.h / 2, r = kit.size.h * 0.25, n = 4, p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.cycle needs a key');
  for (let i = 0; i < n; i++) {
    const a0 = -Math.PI / 2 + (i / n) * Math.PI * 2 + 0.18;
    const a1 = -Math.PI / 2 + ((i + 1) / n) * Math.PI * 2 - 0.18;
    const ap = p < 1 ? span(p, i / n, (i + 1) / n) : 1;
    if (ap <= 0) continue;
    const pts = ring(x, y, r, r, { start: a0, turns: (a1 - a0) / (Math.PI * 2), n: 16 });
    const end = pts.at(-1);
    kit.mark('arrow', { key: `${key}:${i}`, x: pts[0][0], y: pts[0][1], x2: end[0], y2: end[1], bow: -0.22, color: o.color ?? 'accent', z, p: ap < 1 ? ap : undefined, width: lineFor(kit, 1.3) });
  }
}

/** Keyed dots in a box: grains, seeds, molecules, appearing as p goes. */
export function stipple(kit, o = {}) {
  const { key, x = 0, y = 0, w = kit.size.w, h = kit.size.h, n = 40, p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.stipple needs a key');
  for (let i = 0; i < n; i++) {
    const dp = p < 1 ? span(p, i / n, (i + 1) / n) : undefined;
    if (dp === 0) continue;
    kit.mark('dot', { key: `${key}:${i}`, x: x + w * rand('stipple', key, i), y: y + h * rand('stipple-y', key, i), r: (o.r ?? 4) * (0.7 + 0.6 * rand('stipple-r', key, i)), color: o.color ?? 'ink', z, p: dp, sound: i === 0 && o.sound !== null ? 'tap' : QUIET });
  }
}

/** The sun: a disc coloured in, its rays drawn round it. */
export function sun(kit, o = {}) {
  const { key, x = kit.size.w * 0.8, y = kit.size.h * 0.2, r = kit.size.h * 0.08, p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.sun needs a key');
  colour(kit, { key: `${key}:disc`, shape: { x, y, rx: r, ry: r }, color: 'sun', p: p < 1 ? span(p, 0.2, 0.7) : 1, z });
  kit.stroke(ring(x, y, r, r, { n: 30 }), { key: `${key}:edge`, width: lineFor(kit), color: 'ochre', z, progress: prog(p, 0, 0.3) });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const rp = p < 1 ? span(p, 0.6 + i * 0.04, 0.7 + i * 0.04) : 1;
    if (rp <= 0) continue;
    kit.stroke([[x + Math.cos(a) * r * 1.3, y + Math.sin(a) * r * 1.3], [x + Math.cos(a) * r * 1.65, y + Math.sin(a) * r * 1.65]], { key: `${key}:ray${i}`, width: lineFor(kit), color: 'ochre', z, progress: rp < 1 ? rp : undefined, sound: QUIET });
  }
}

/** A cloud, coloured a pale grey-blue; `rain` draws rain under it. */
export function cloud(kit, o = {}) {
  const { key, x = kit.size.w / 2, y = kit.size.h * 0.25, w = kit.size.w * 0.25, p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.cloud needs a key');
  const h = w * 0.42;
  const pts = [];
  const bumps = [[-0.36, 0.12, 0.22], [-0.12, -0.12, 0.3], [0.2, -0.08, 0.26], [0.38, 0.12, 0.18]];
  for (const [i, [u, v, r]] of bumps.entries()) pts.push(...ring(x + u * w, y + v * h, r * w, r * w * 0.85, { start: Math.PI * (i === 0 ? 0.5 : 1.05), turns: i === 0 ? 0.55 : 0.45, n: 10 }));
  pts.push([x + 0.38 * w, y + 0.12 * h + 0.18 * w * 0.85], [x - 0.36 * w, y + 0.12 * h + 0.22 * w * 0.85]);
  colour(kit, { key: `${key}:grey`, shape: pts, color: 'mist', p: p < 1 ? span(p, 0.35, 0.8) : 1, alpha: 0.5, z });
  kit.stroke([...pts, pts[0]], { key: `${key}:edge`, width: lineFor(kit), z, progress: prog(p, 0, 0.35) });
  if (o.rain) {
    for (let i = 0; i < 7; i++) {
      const rp = p < 1 ? span(p, 0.75, 1) : 1;
      if (rp <= 0) continue;
      const rx = x - w * 0.3 + (w * 0.6 * i) / 6;
      const ry = y + h * 0.75;
      kit.stroke([[rx, ry], [rx - w * 0.04, ry + h * (0.6 + 0.3 * rand('rain', key, i)) * rp]], { key: `${key}:rain${i}`, width: lineFor(kit, 0.8), color: 'water', z, sound: QUIET });
    }
  }
}

/** Water seen from the side: its surface in waves (moving with t), coloured blue below. */
export function water(kit, o = {}) {
  const { key, x = 0, y = kit.size.h * 0.6, w = kit.size.w, h = kit.size.h * 0.4, t = 0, p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.water needs a key');
  const n = 48;
  const surface = Array.from({ length: n + 1 }, (_, i) => [x + (w * i) / n, y + Math.sin(i * 0.8 + t * 1.6) * h * 0.02]);
  colour(kit, { key: `${key}:blue`, shape: [...surface, [x + w, y + h], [x, y + h]], color: 'water', p: p < 1 ? span(p, 0.3, 1) : 1, angle: 8, z });
  kit.stroke(surface, { key: `${key}:surface`, width: lineFor(kit), color: 'water', z, progress: prog(p, 0, 0.3) });
  return bounds([[x, y], [x + w, y + h]]);
}
