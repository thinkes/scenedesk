// Shot 1 (hook): the bird's names in every language vs actually knowing the bird.
export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const s = k.safe;
  k.banner({ key: 's1-ban', x: w / 2, y: s.y + s.h * 0.12, text: 'THE ILLUSION', size: h * 0.055, fill: 'accent', p: f.between(0.35, 1.4) });
  const tags = [
    { x: s.x + s.w * 0.06, y: s.y + s.h * 0.32, title: 'English' },
    { x: s.x + s.w * 0.08, y: s.y + s.h * 0.54, title: 'Latin' },
    { x: s.x + s.w * 0.05, y: s.y + s.h * 0.74, title: 'Japanese' },
  ];
  const b0 = tags.map((t, i) => k.box({ key: `s1-t${i}`, kind: 'tag', x: t.x, y: t.y, w: s.w * 0.22, h: s.h * 0.13, title: t.title, size: h * 0.038, tint: 'shade', p: f.between(0.8 + i * 0.55, 1.8 + i * 0.55) }));
  const cloud = k.box({ key: 's1-cloud', kind: 'cloud', x: s.x + s.w * 0.44, y: s.y + s.h * 0.34, w: s.w * 0.48, h: s.h * 0.44, title: 'Name ≠ Knowing', size: h * 0.065, tint: 'highlight', p: f.between(2.3, 4.0) });
  k.connect({ key: 's1-c1', from: b0[1], to: cloud, bend: -0.08, p: f.between(2.6, 3.6) });
  k.icon('question', { key: 's1-q', x: s.x + s.w * 0.90, y: s.y + s.h * 0.15, size: h * 0.10, p: f.between(3.4, 4.4) });
}
