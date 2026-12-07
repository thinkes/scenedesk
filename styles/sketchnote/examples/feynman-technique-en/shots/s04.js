// Shot 4 (l04–l05): shut the book, take a blank sheet, Step 1 — explain in plain words.
export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const s = k.safe;
  k.banner({ key: 's4-ban', x: w / 2, y: s.y + s.h * 0.12, text: 'THE BLANK-PAGE TEST', size: h * 0.052, fill: 'accent', p: f.between(0.4, 1.6) });
  k.number({ key: 's4-n1', x: s.x + s.w * 0.12, y: s.y + s.h * 0.42, n: 1, r: h * 0.042, p: f.between(2.8, 3.8) });
  const card = k.box({ key: 's4-b1', kind: 'round', x: s.x + s.w * 0.19, y: s.y + s.h * 0.3, w: s.w * 0.48, h: s.h * 0.52, title: 'Write in plain words', titleAt: 'top', size: h * 0.05, p: f.between(3.0, 4.6) });
  k.mark('highlight', { key: 's4-hi', x: card.inner.x + card.inner.w * 0.08, y: card.inner.y + card.inner.h * 0.46, x2: card.inner.x + card.inner.w * 0.85, h: h * 0.046, p: f.between(5.0, 6.2) });
  k.bullets({ key: 's4-bul', x: card.inner.x + card.inner.w * 0.12, y: card.inner.y + card.inner.h * 0.46, items: ['No textbook open', 'No borrowed jargon', 'Clear to a twelve-year-old'], marker: 'arrow', size: h * 0.04, gap: h * 0.085, p: f.between(4.8, 10.0) });
  k.icon('pencil', { key: 's4-pen', x: s.x + s.w * 0.82, y: s.y + s.h * 0.54, size: h * 0.18, p: f.between(1.5, 2.5) });
}
