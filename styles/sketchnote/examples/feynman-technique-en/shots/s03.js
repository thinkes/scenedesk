// Shot 3: highlighting feels productive until someone asks you to explain it.
export function draw(f) {
  const k = f.kit;
  const { h } = k.size;
  const s = k.safe;
  const page = k.box({ key: 's3-page', kind: 'box', x: s.x + s.w * 0.08, y: s.y + s.h * 0.12, w: s.w * 0.42, h: s.h * 0.72, title: 'Highlighted notes', titleAt: 'top', size: h * 0.046, p: f.between(0.2, 1.4) });
  // yellow highlighter strokes over jargon lines
  k.mark('highlight', { key: 's3-h1', x: page.inner.x + page.inner.w * 0.08, y: page.inner.y + page.inner.h * 0.4, x2: page.inner.x + page.inner.w * 0.9, h: h * 0.042, p: f.between(1.2, 2.2) });
  k.text('s3-l1', 'Complex jargon', { x: page.inner.x + page.inner.w * 0.12, y: page.inner.y + page.inner.h * 0.4, size: h * 0.04, role: 'label', align: 'left', reveal: 'write', p: f.between(1.4, 2.4) });
  k.text('s3-l2', 'Familiar definitions', { x: page.inner.x + page.inner.w * 0.12, y: page.inner.y + page.inner.h * 0.62, size: h * 0.04, role: 'label', align: 'left', reveal: 'write', p: f.between(2.0, 3.0) });

  const blank = k.box({ key: 's3-blank', kind: 'cloud', x: s.x + s.w * 0.58, y: s.y + s.h * 0.08, w: s.w * 0.34, h: s.h * 0.24, title: 'Explain it?', size: h * 0.052, p: f.between(3.4, 4.6) });
  k.connect({ key: 's3-arr', from: page, to: blank, bend: -0.1, p: f.between(3.5, 4.4) });
  k.person({ key: 's3-p', x: s.x + s.w * 0.75, y: s.y + s.h * 0.92, h: s.h * 0.34, pose: 'shrug', mood: 'surprised', tint: 'accent', p: f.between(3.8, 5.0) });
}
