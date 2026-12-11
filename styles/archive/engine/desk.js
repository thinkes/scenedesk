// What lies on the light table: documents, photographs, slides and strips of negatives. Each is placed by its
// centre, may be turned a few degrees (`rotate`, in degrees), and slides onto the table as `p` goes from 0 to 1 (a
// hand laying it down; `enter: 'fade'` or `'none'` instead). Everything draws through the kit.
//
//   kit.document({ key, x, y, w, h, kind, rotate, text, title, asset, lines, p, enter, z })
//       kind  letter | card | clipping | ledger | map | telegram | blank
//       text  typed lines that matter (drawn by code); without it the page holds lines nobody needs to read
//   kit.photo({ key, x, y, w, h, rotate, asset, caption, tone, p, enter, z })   a print with a white border
//   kit.slide({ key, x, y, size, rotate, asset, label, p, enter, z })           a 35 mm slide in its mount, lit from below
//   kit.strip({ key, x, y, w, frames, rotate, asset, p, enter, z })             a strip of negatives
import { rand } from '../../../engine/runtime/random.js';
import { ring } from '../../../engine/runtime/lines.js';

const clamp01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);
const rad = (deg) => (deg * Math.PI) / 180;
// a drawn thing sounds once, as it lands; the other parts name a sound no cue plays
const QUIET = 'pen';

/** Where a thing lies: a function from its own offsets (u, v from its centre) to the scene, as it slides on. */
export function placer(kit, o) {
  const p = clamp01(o.p ?? 1);
  const enter = o.enter ?? 'slide';
  const e = 1 - (1 - p) ** 3;
  const slide = enter === 'slide' ? 1 - e : 0;
  const cx = (o.x ?? kit.size.w / 2) + slide * kit.size.w * 0.06;
  const cy = (o.y ?? kit.size.h / 2) + slide * kit.size.h * 0.8;
  const angle = rad(o.rotate ?? 0) + slide * 0.14;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return {
    cx,
    cy,
    angle,
    alpha: enter === 'fade' ? p : 1,
    at: (u, v) => [cx + u * cos - v * sin, cy + u * sin + v * cos],
  };
}

const rect = (at, x0, y0, x1, y1) => [at(x0, y0), at(x1, y0), at(x1, y1), at(x0, y1)];

/** A sheet lying on the table: its faint shadow, its paper and its edge. */
function sheet(kit, key, at, w, h, color, alpha, z) {
  const off = Math.max(2, Math.min(w, h) * 0.012);
  kit.path(rect((u, v) => at(u + off, v + off), -w / 2, -h / 2, w / 2, h / 2), { key: `${key}:shadow`, fill: true, color: kit.tokens.ink, alpha: 0.13 * alpha, z });
  kit.path(rect(at, -w / 2, -h / 2, w / 2, h / 2), { key: `${key}:sheet`, fill: true, color, alpha, z });
  kit.stroke([...rect(at, -w / 2, -h / 2, w / 2, h / 2), at(-w / 2, -h / 2)], { key: `${key}:edge`, width: Math.max(1, Math.min(w, h) * 0.004), color: kit.tokens.ink4, tone: alpha, z, sound: QUIET });
}

/** Lines of type nobody needs to read: grey bars of keyed lengths. */
function typedLines(kit, key, at, x0, y0, x1, y1, n, { alpha = 1, z = 1, gap, weight = 0.38, ragged = 0.35 } = {}) {
  const step = gap ?? (y1 - y0) / Math.max(1, n);
  const th = Math.max(1.5, step * weight * 0.5);
  for (let i = 0; i < n; i++) {
    const y = y0 + step * (i + 0.5);
    if (y > y1) break;
    const len = (x1 - x0) * (1 - ragged * rand('typed', key, i) * (i === n - 1 ? 1.6 : 1));
    kit.path(rect(at, x0, y - th, x0 + Math.max(th * 4, len), y + th), { key: `${key}:l${i}`, fill: true, color: kit.tokens.ink2, alpha: 0.42 * alpha, z });
  }
}

const PAPERS = { letter: 'sheet', card: 'card', clipping: 'news', ledger: 'sheet', map: 'map', telegram: 'manila', blank: 'sheet' };

/** A document on the table. Returns its centre and size, and `at` to place more on it. */
export function document(kit, o = {}) {
  const { key, w = kit.size.w * 0.3, h = kit.size.h * 0.5, kind = 'letter', z = 1 } = o;
  if (!key) throw new Error('kit.document needs a key');
  if (!PAPERS[kind]) throw new Error(`kit.document: kind must be one of ${Object.keys(PAPERS).join(', ')}`);
  if (o.p !== undefined) kit.cue('paper', o.p, `${key}:lay`);
  const pl = placer(kit, o);
  const { at, alpha } = pl;
  sheet(kit, key, at, w, h, kit.tokens[PAPERS[kind]] ?? kit.tokens.sheet, alpha, z);
  const m = Math.min(w, h) * 0.1;
  const ink = kit.tokens.ink;
  const thin = Math.max(1, Math.min(w, h) * 0.005);
  const lines = o.lines ?? Math.max(4, Math.round(h / (kit.size.h * 0.045)));
  if (o.asset) {
    kit.asset(o.asset, { key: `${key}:scan`, x: pl.cx, y: pl.cy, w: w - 2 * m * 0.6, h: h - 2 * m * 0.6, rotate: pl.angle, alpha, z });
  } else if (kind === 'card') {
    kit.stroke([at(-w / 2 + m * 0.5, -h / 2 + h * 0.22), at(w / 2 - m * 0.5, -h / 2 + h * 0.22)], { key: `${key}:red`, width: thin * 1.6, color: kit.tokens.accent, tone: alpha, z, sound: QUIET });
    for (let i = 1; i <= 5; i++) {
      const v = -h / 2 + h * 0.22 + ((h * 0.72) / 6) * i;
      kit.stroke([at(-w / 2 + m * 0.5, v), at(w / 2 - m * 0.5, v)], { key: `${key}:rule${i}`, width: thin, color: kit.tokens.blue, tone: 0.5 * alpha, z, sound: QUIET });
    }
    kit.stroke(ring(...at(0, h / 2 - h * 0.08), h * 0.035, h * 0.035, { n: 16 }), { key: `${key}:hole`, width: thin, color: kit.tokens.ink3, tone: alpha, z, sound: QUIET });
  } else if (kind === 'clipping') {
    kit.path(rect(at, -w / 2 + m, -h / 2 + m, w / 2 - m, -h / 2 + m + h * 0.08), { key: `${key}:head`, fill: true, color: ink, alpha: 0.7 * alpha, z });
    const cw = (w - 2 * m - m * 0.5) / 2;
    kit.path(rect(at, -w / 2 + m, -h / 2 + m + h * 0.13, -w / 2 + m + cw, -h / 2 + m + h * 0.42), { key: `${key}:pic`, fill: true, color: kit.tokens.ink3, alpha: 0.45 * alpha, z });
    typedLines(kit, `${key}:c1`, at, -w / 2 + m, -h / 2 + m + h * 0.45, -w / 2 + m + cw, h / 2 - m, lines - 3, { alpha, z, ragged: 0.1 });
    typedLines(kit, `${key}:c2`, at, -w / 2 + m * 1.5 + cw, -h / 2 + m + h * 0.13, w / 2 - m, h / 2 - m, lines, { alpha, z, ragged: 0.1 });
  } else if (kind === 'ledger') {
    for (let i = 0; i <= lines; i++) {
      const v = -h / 2 + m + ((h - 2 * m) / lines) * i;
      kit.stroke([at(-w / 2 + m * 0.5, v), at(w / 2 - m * 0.5, v)], { key: `${key}:row${i}`, width: thin, color: kit.tokens.green, tone: 0.55 * alpha, z, sound: QUIET });
    }
    for (const u of [-0.12, 0.2]) kit.stroke([at(w * u, -h / 2 + m), at(w * u, h / 2 - m)], { key: `${key}:col${u}`, width: thin * 1.4, color: kit.tokens.accent, tone: 0.55 * alpha, z, sound: QUIET });
    for (let i = 0; i < lines; i++) {
      const v = -h / 2 + m + ((h - 2 * m) / lines) * (i + 0.5);
      const len = w * (0.12 + 0.12 * rand('ledger', key, i));
      kit.path(rect(at, w * 0.2 + m * 0.4, v - thin * 1.5, w * 0.2 + m * 0.4 + len, v + thin * 1.5), { key: `${key}:n${i}`, fill: true, color: kit.tokens.ink2, alpha: 0.5 * alpha, z });
      kit.path(rect(at, -w / 2 + m, v - thin * 1.5, -w / 2 + m + w * 0.25 * (0.5 + 0.5 * rand('ledger-w', key, i)), v + thin * 1.5), { key: `${key}:w${i}`, fill: true, color: kit.tokens.ink2, alpha: 0.4 * alpha, z });
    }
  } else if (kind === 'map') {
    // contours, a river and a grid: a map nobody needs to read
    for (let i = 1; i <= 4; i++) {
      const pts = ring(0, 0, w * 0.1 * i, h * 0.08 * i, { n: 40 }).map(([u, v], j) => at(u + Math.sin(j * 0.7 + i) * w * 0.012 - w * 0.12, v + Math.cos(j * 0.5) * h * 0.01 - h * 0.05));
      kit.stroke(pts, { key: `${key}:contour${i}`, width: thin, color: kit.tokens.ochre, tone: alpha, z, sound: QUIET });
    }
    const river = Array.from({ length: 20 }, (_, j) => at(-w / 2 + m + ((w - 2 * m) * j) / 19, h * 0.2 + Math.sin(j * 0.6) * h * 0.08));
    kit.stroke(river, { key: `${key}:river`, width: thin * 2.2, color: kit.tokens.blue, tone: 0.8 * alpha, z, sound: QUIET });
    for (let i = 1; i < 4; i++) {
      kit.stroke([at(-w / 2 + (w * i) / 4, -h / 2 + m * 0.4), at(-w / 2 + (w * i) / 4, h / 2 - m * 0.4)], { key: `${key}:gx${i}`, width: thin * 0.8, color: kit.tokens.ink4, tone: alpha, z, sound: QUIET });
      kit.stroke([at(-w / 2 + m * 0.4, -h / 2 + (h * i) / 4), at(w / 2 - m * 0.4, -h / 2 + (h * i) / 4)], { key: `${key}:gy${i}`, width: thin * 0.8, color: kit.tokens.ink4, tone: alpha, z, sound: QUIET });
    }
    kit.path([at(w / 2 - m * 1.5, -h / 2 + m * 0.7), at(w / 2 - m * 1.15, -h / 2 + m * 2.1), at(w / 2 - m * 1.85, -h / 2 + m * 2.1)], { key: `${key}:north`, fill: true, color: ink, alpha: 0.7 * alpha, z });
  } else if (kind === 'telegram') {
    kit.path(rect(at, -w / 2 + m, -h / 2 + m, w / 2 - m, -h / 2 + m + h * 0.1), { key: `${key}:band`, fill: true, color: kit.tokens.ink3, alpha: 0.5 * alpha, z });
    for (let i = 0; i < 3; i++) {
      const v = -h / 2 + h * (0.34 + 0.16 * i);
      kit.path(rect(at, -w / 2 + m, v - h * 0.045, w / 2 - m * (1.2 + i * 0.6), v + h * 0.045), { key: `${key}:strip${i}`, fill: true, color: kit.tokens.sheet, alpha, z });
      typedLines(kit, `${key}:s${i}`, at, -w / 2 + m * 1.3, v - h * 0.03, w / 2 - m * (1.5 + i * 0.6), v + h * 0.03, 1, { alpha, z, ragged: 0 });
    }
  } else if (kind === 'letter') {
    kit.path(rect(at, -w / 2 + m, -h / 2 + m, -w / 2 + m + w * 0.3, -h / 2 + m + h * 0.03), { key: `${key}:from`, fill: true, color: ink, alpha: 0.55 * alpha, z });
    kit.path(rect(at, w / 2 - m - w * 0.22, -h / 2 + m + h * 0.07, w / 2 - m, -h / 2 + m + h * 0.095), { key: `${key}:date`, fill: true, color: ink, alpha: 0.45 * alpha, z });
    if (!o.text) typedLines(kit, `${key}:body`, at, -w / 2 + m, -h / 2 + m + h * 0.16, w / 2 - m, h / 2 - m - h * 0.12, lines, { alpha, z });
    const sx = w / 2 - m - w * 0.3;
    const sig = Array.from({ length: 14 }, (_, j) => at(sx + (w * 0.28 * j) / 13, h / 2 - m - h * 0.05 + Math.sin(j * 1.7) * h * 0.018));
    kit.stroke(sig, { key: `${key}:sign`, width: thin * 1.4, color: kit.tokens.blue, tone: alpha, z, sound: QUIET });
  }
  // the words that matter, typed on the document; and its title across the top
  const size = o.size ?? Math.min(h * 0.07, kit.size.h * 0.045);
  if (o.title) kit.text(`${key}:title`, o.title, { x: at(0, -h / 2 + m + size * 0.6)[0], y: at(0, -h / 2 + m + size * 0.6)[1], size: size * 1.15, role: 'label', align: 'center', rotate: pl.angle, z, alpha, weight: 700 });
  // `typed` (0 → 1) types the lines one after another. The document sounds once: as it lands, when it is laid in this
  // shot (its typing is part of that movement), or as its first line starts, when it was already lying there
  const text = [].concat(o.text ?? []);
  const typingHeard = o.p === undefined;
  for (const [i, line] of text.entries()) {
    const [tx, ty] = at(-w / 2 + m, -h / 2 + m + h * 0.2 + i * size * 1.5);
    const typing = o.typed !== undefined && o.typed < 1;
    kit.text(`${key}:t${i}`, line, { x: tx, y: ty, size, role: 'label', align: 'left', rotate: pl.angle, z, alpha, reveal: typing ? 'write' : undefined, sound: i === 0 && typingHeard ? undefined : null, p: typing ? clamp01(o.typed * text.length - i) : undefined });
  }
  return { x: pl.cx, y: pl.cy, w, h, angle: pl.angle, at };
}

/** A photographic print with a white border: a found picture (`asset`) or a print that only shows its tones. */
export function photo(kit, o = {}) {
  const { key, w = kit.size.w * 0.26, h = kit.size.h * 0.36, z = 1 } = o;
  if (!key) throw new Error('kit.photo needs a key');
  if (o.p !== undefined) kit.cue('paper', o.p, `${key}:lay`);
  const pl = placer(kit, o);
  const { at, alpha } = pl;
  const b = Math.min(w, h) * (o.border ?? 0.06);
  const bottom = o.caption ? b * 3.2 : b;
  sheet(kit, key, at, w, h, kit.tokens.print, alpha, z);
  const iw = w - 2 * b;
  const ih = h - b - bottom;
  const icy = -h / 2 + b + ih / 2;
  if (o.asset) {
    const [cx, cy] = at(0, icy);
    kit.asset(o.asset, { key: `${key}:picture`, x: cx, y: cy, w: iw, h: ih, rotate: pl.angle, alpha, z, filter: o.tone === 'colour' ? undefined : o.tone === 'grey' ? 'grayscale(1)' : 'sepia(0.55)' });
  } else {
    // the tones of a print: a sky, a horizon, a few dark shapes
    const x0 = -iw / 2;
    const y0 = icy - ih / 2;
    kit.path(rect(at, x0, y0, x0 + iw, y0 + ih), { key: `${key}:sky`, fill: true, color: kit.tokens.ink4, alpha: 0.85 * alpha, z });
    kit.path(rect(at, x0, y0 + ih * 0.62, x0 + iw, y0 + ih), { key: `${key}:land`, fill: true, color: kit.tokens.ink3, alpha: 0.8 * alpha, z });
    for (let i = 0; i < 4; i++) {
      const u = x0 + iw * (0.15 + 0.22 * i + 0.05 * rand('print', key, i));
      const hh = ih * (0.18 + 0.25 * rand('print-h', key, i));
      kit.path(rect(at, u, y0 + ih * 0.62 - hh, u + iw * 0.1, y0 + ih * 0.62), { key: `${key}:shape${i}`, fill: true, color: kit.tokens.ink2, alpha: 0.75 * alpha, z });
    }
  }
  if (o.caption) {
    const [cx, cy] = at(0, h / 2 - bottom / 2);
    kit.text(`${key}:caption`, o.caption, { x: cx, y: cy, size: Math.min(bottom * 0.42, kit.size.h * 0.04), role: 'label', align: 'center', rotate: pl.angle, z, alpha, color: kit.tokens.ink2 });
  }
  return { x: pl.cx, y: pl.cy, w, h, angle: pl.angle, at, picture: { x: at(0, icy)[0], y: at(0, icy)[1], w: iw, h: ih } };
}

/** A 35 mm slide in its card mount, glowing with the table's light. */
export function slide(kit, o = {}) {
  const { key, size = kit.size.h * 0.24, z = 1 } = o;
  if (!key) throw new Error('kit.slide needs a key');
  if (o.p !== undefined) kit.cue('tap', o.p, `${key}:lay`);
  const pl = placer(kit, o);
  const { at, alpha } = pl;
  const s = size / 2;
  kit.path(rect((u, v) => at(u + s * 0.04, v + s * 0.04), -s, -s, s, s), { key: `${key}:shadow`, fill: true, color: kit.tokens.ink, alpha: 0.12 * alpha, z });
  kit.path(rect(at, -s, -s, s, s), { key: `${key}:mount`, fill: true, color: kit.tokens.mount, alpha, z });
  const ww = s * 1.44;
  const wh = s * 0.96;
  if (o.asset) {
    kit.asset(o.asset, { key: `${key}:frame`, x: pl.cx, y: pl.cy, w: ww, h: wh, rotate: pl.angle, alpha, z });
  } else {
    kit.path(rect(at, -ww / 2, -wh / 2, ww / 2, wh / 2), { key: `${key}:window`, fill: true, color: kit.tokens.glow, alpha, z });
    kit.path(rect(at, -ww / 2, wh * 0.1, ww / 2, wh / 2), { key: `${key}:window-low`, fill: true, color: kit.tokens.blue, alpha: 0.35 * alpha, z });
  }
  kit.stroke([...rect(at, -ww / 2, -wh / 2, ww / 2, wh / 2), at(-ww / 2, -wh / 2)], { key: `${key}:edge`, width: Math.max(1, s * 0.02), color: kit.tokens.ink3, tone: alpha, z, sound: QUIET });
  if (o.label) {
    const [lx, ly] = at(0, s * 0.74);
    kit.text(`${key}:label`, o.label, { x: lx, y: ly, size: s * 0.16, role: 'label', align: 'center', rotate: pl.angle, z, alpha });
  }
  return { x: pl.cx, y: pl.cy, w: size, h: size, angle: pl.angle, at };
}

/** A strip of negatives: the dark film, its sprocket holes, and its frames. */
export function strip(kit, o = {}) {
  const { key, w = kit.size.w * 0.6, frames = 5, z = 1 } = o;
  if (!key) throw new Error('kit.strip needs a key');
  if (o.p !== undefined) kit.cue('tap', o.p, `${key}:lay`);
  const pl = placer(kit, o);
  const { at, alpha } = pl;
  const h = o.h ?? w / (frames * 1.5) * 1.05;
  kit.path(rect(at, -w / 2, -h / 2, w / 2, h / 2), { key: `${key}:film`, fill: true, color: kit.tokens.film, alpha: 0.9 * alpha, z });
  const fw = w / frames;
  const holes = Math.round(w / (h * 0.16));
  for (let i = 0; i < holes; i++) {
    const u = -w / 2 + (w * (i + 0.5)) / holes;
    for (const v of [-h / 2 + h * 0.08, h / 2 - h * 0.08]) kit.path(rect(at, u - h * 0.03, v - h * 0.035, u + h * 0.03, v + h * 0.035), { key: `${key}:hole${i}:${v > 0 ? 'b' : 't'}`, fill: true, color: kit.tokens.glow, alpha, z });
  }
  for (let i = 0; i < frames; i++) {
    const u = -w / 2 + fw * i + fw * 0.08;
    kit.path(rect(at, u, -h / 2 + h * 0.2, u + fw * 0.84, h / 2 - h * 0.2), { key: `${key}:frame${i}`, fill: true, color: kit.tokens.negative, alpha: (0.55 + 0.3 * rand('neg', key, i)) * alpha, z });
  }
  return { x: pl.cx, y: pl.cy, w, h, angle: pl.angle, at };
}
