// Side by side: two things on one sheet, so the eye compares them (§6.7). Two boxes in the safe area, a title
// over each, a dry brush stroke between them. Each side draws itself into its box, given how far it is revealed.
//
//   sideBySide(kit, f, { left: { title, draw(f, box) }, right: { title, draw(f, box) },
//                        divider: 'brush' | 'none', reveal: 'together' | 'left-first', p })
//   box: { x, y, w, h, p, side }   p: how far that side is revealed, 0 → 1
// Only the kit is used, so it works in any style.
const clamp01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);
const span = (p, a, b) => clamp01((p - a) / (b - a));

export function sideBySide(kit, f, { left, right, divider = 'brush', reveal = 'together', p = 1, gutter = 0.06, titleSize } = {}) {
  if (!left || !right) throw new Error('sideBySide needs a left and a right');
  const safe = kit.safe;
  const stacked = safe.h > safe.w * 1.15;
  const size = titleSize ?? Math.round(Math.min(64, (stacked ? safe.w : safe.h) * 0.075));

  if (stacked) {
    // Vertical frames (9:16): stack the two halves top and bottom with a horizontal divider.
    const gap = safe.h * gutter;
    const halfH = (safe.h - gap) / 2;
    const head = size * 1.5;
    const bodyH = Math.max(40, halfH - head);
    const sides = [
      { def: left, side: 'left', y: safe.y, p: reveal === 'left-first' ? span(p, 0, 0.5) : p },
      { def: right, side: 'right', y: safe.y + halfH + gap, p: reveal === 'left-first' ? span(p, 0.5, 1) : p },
    ];
    if (divider === 'brush') {
      const y = safe.y + halfH + gap / 2;
      kit.stroke([[safe.x + safe.w * 0.04, y], [safe.x + safe.w * 0.5, y + 2], [safe.x + safe.w * 0.96, y - 2]], {
        width: Math.max(4, safe.w * 0.006), tone: 0.8, dry: 0.7, progress: span(p, 0, 0.25), key: 'side-by-side:divider',
      });
    }
    const boxes = {};
    for (const s of sides) {
      const box = { x: safe.x, y: s.y + head, w: safe.w, h: bodyH, p: s.p, side: s.side };
      boxes[s.side] = box;
      if (s.p <= 0) continue;
      if (s.def.title) {
        kit.text(`side-by-side:${s.side}:title`, s.def.title, { x: safe.x + safe.w / 2, y: s.y + size * 0.65, size, role: 'label', align: 'center', reveal: 'write', p: span(s.p, 0, 0.35) });
      }
      s.def.draw?.(f, { ...box, p: span(s.p, 0.15, 1) });
    }
    return boxes;
  }

  const gap = safe.w * gutter;
  const w = (safe.w - gap) / 2;
  const top = safe.y + size * 1.6;
  const h = safe.y + safe.h - top;
  const sides = [
    { def: left, side: 'left', x: safe.x, p: reveal === 'left-first' ? span(p, 0, 0.5) : p },
    { def: right, side: 'right', x: safe.x + w + gap, p: reveal === 'left-first' ? span(p, 0.5, 1) : p },
  ];
  if (divider === 'brush') {
    const x = safe.x + w + gap / 2;
    kit.stroke([[x, safe.y + safe.h * 0.04], [x + 3, safe.y + safe.h * 0.5], [x - 2, safe.y + safe.h * 0.96]], {
      width: Math.max(4, safe.w * 0.006), tone: 0.8, dry: 0.7, progress: span(p, 0, 0.25), key: 'side-by-side:divider',
    });
  }
  const boxes = {};
  for (const s of sides) {
    const box = { x: s.x, y: top, w, h, p: s.p, side: s.side };
    boxes[s.side] = box;
    if (s.p <= 0) continue;
    if (s.def.title) {
      kit.text(`side-by-side:${s.side}:title`, s.def.title, { x: s.x + w / 2, y: safe.y + size * 0.7, size, role: 'label', align: 'center', reveal: 'write', p: span(s.p, 0, 0.35) });
    }
    s.def.draw?.(f, { ...box, p: span(s.p, 0.15, 1) });
  }
  return boxes;
}
