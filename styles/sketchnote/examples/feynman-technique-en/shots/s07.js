// Shot 7 (l08): Step 4 — strip it down with one concrete example until it fits on a single page.
export function draw(f) {
  const k = f.kit;
  const { h } = k.size;
  const s = k.safe;
  k.number({ key: 's7-n4', x: s.x + s.w * 0.1, y: s.y + s.h * 0.14, n: 4, r: h * 0.046, fill: false, p: f.between(0.2, 1.0) });
  k.text('s7-hd', 'Strip down to one page', { x: s.x + s.w * 0.16, y: s.y + s.h * 0.14, size: h * 0.056, role: 'title', align: 'left', reveal: 'write', p: f.between(0.3, 1.6) });
  const messy = k.box({ key: 's7-m', kind: 'cloud', x: s.x + s.w * 0.06, y: s.y + s.h * 0.32, w: s.w * 0.34, h: s.h * 0.44, title: 'Long rough draft', size: h * 0.044, tint: 'shade', p: f.between(0.8, 2.0) });
  const clean = k.box({ key: 's7-c', kind: 'round', x: s.x + s.w * 0.54, y: s.y + s.h * 0.28, w: s.w * 0.38, h: s.h * 0.52, title: 'One clear page', titleAt: 'top', size: h * 0.048, tint: 'highlight', p: f.between(2.2, 3.6) });
  k.connect({ key: 's7-arr', from: messy, to: clean, bend: -0.08, p: f.between(2.0, 3.0) });
  k.bullets({ key: 's7-b', x: clean.inner.x + clean.inner.w * 0.1, y: clean.inner.y + clean.inner.h * 0.48, items: ['Plain words', 'One real example'], marker: 'check', size: h * 0.04, gap: h * 0.09, p: f.between(3.2, 5.2) });
}
