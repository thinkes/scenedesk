// Counting and proportion: a quantity the viewer can see (§6.7). n items in a grid appear one by one; then k of
// them are toned with the style's accent; then a label is written. "Nine in ten" becomes ten marks and nine red.
//
//   countGrid(kit, f, { n, cols, highlight: k, item: assetName | 'dot', label?, order: 'reading' | 'scatter',
//                       p, box?, size? })
// Timing within p: items 0 → 0.6, accent 0.6 → 0.8, label 0.8 → 1. Only the kit is used, so it works in any style,
// and the order of a scatter comes from keyed random (f.rand), never Math.random.
const clamp01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);
const span = (p, a, b) => clamp01((p - a) / (b - a));

export function countGrid(kit, f, { n, cols, highlight = 0, item = 'dot', label, order = 'reading', p = 1, box, size, labelSize } = {}) {
  if (!(Number.isInteger(n) && n > 0)) throw new Error('countGrid needs n, a whole number above 0');
  if (!(Number.isInteger(highlight) && highlight >= 0 && highlight <= n)) throw new Error(`countGrid: highlight must be 0 to ${n}`);
  const c = cols ?? Math.ceil(Math.sqrt(n * 1.6));
  const rows = Math.ceil(n / c);
  const area = box ?? { x: kit.safe.x + kit.safe.w * 0.1, y: kit.safe.y + kit.safe.h * 0.08, w: kit.safe.w * 0.8, h: kit.safe.h * (label ? 0.66 : 0.84) };
  const cell = Math.min(area.w / c, area.h / rows);
  const ox = area.x + (area.w - cell * c) / 2 + cell / 2;
  const oy = area.y + (area.h - cell * rows) / 2 + cell / 2;
  const rand = (...keys) => (f.rand ? f.rand('count', ...keys) : 0.5);
  // the order the items appear in: reading order, or a keyed shuffle
  const sequence = Array.from({ length: n }, (_, i) => i);
  if (order === 'scatter') sequence.sort((a, b) => rand('order', a) - rand('order', b));
  const rank = new Array(n);
  sequence.forEach((i, k) => {
    rank[i] = k;
  });
  // the accented ones: the last k in reading order for a grid (so the odd ones out stand together), keyed for a scatter
  const accented = new Set(order === 'scatter' ? [...sequence].sort((a, b) => rand('accent', a) - rand('accent', b)).slice(0, highlight) : Array.from({ length: highlight }, (_, j) => j));
  const tokens = kit.tokens;
  const itemsP = span(p, 0, 0.6);
  const accentP = span(p, 0.6, 0.8);
  const r = (size ?? cell * 0.28);
  for (let i = 0; i < n; i++) {
    const at = rank[i] / n;
    const ip = clamp01((itemsP - at) * n);
    if (ip <= 0) continue;
    const jx = order === 'scatter' ? (rand('x', i) - 0.5) * cell * 0.5 : 0;
    const jy = order === 'scatter' ? (rand('y', i) - 0.5) * cell * 0.5 : 0;
    const x = ox + (i % c) * cell + jx;
    const y = oy + Math.floor(i / c) * cell + jy;
    const lit = accented.has(i) && accentP > 0;
    if (item === 'dot') {
      kit.mark('dot', { x, y, r, p: ip, color: lit ? tokens.accent : tokens.ink, tone: lit ? 0.6 + 0.35 * accentP : 0.9, key: `count:${i}`, sound: 'tap' });
    } else {
      if (lit) kit.wash({ x: x - r * 1.5, y: y - r * 1.5, w: r * 3, h: r * 3, shape: 'ellipse', color: tokens.accent, alpha: 0.35 * accentP, soft: 0.5, key: `count:accent:${i}` });
      kit.asset(item, { x, y, h: r * 2.6, reveal: 'paper', p: ip, key: `count:${i}` });
    }
  }
  if (label) {
    kit.text('count:label', label, {
      x: area.x + area.w / 2, y: area.y + area.h + (labelSize ?? cell * 0.45) * 1.4, size: labelSize ?? Math.round(Math.min(72, cell * 0.5)),
      role: 'label', align: 'center', reveal: 'write', p: span(p, 0.8, 1),
    });
  }
  return { cell, cols: c, rows };
}
