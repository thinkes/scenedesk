// The starter's shot: a banner, two boxes and the arrow between them, drawn in as the shot runs. (x, y) of a box
// is its top-left; everything is laid out from the frame, so it holds in every format. Each call needs a key.
export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const s = k.safe;
  k.banner({ key: 'title', x: w / 2, y: s.y + s.h * 0.12, text: 'One idea', size: h * 0.07, p: f.between(0, 1.5) });
  const a = k.box({ key: 'from', x: s.x + s.w * 0.04, y: s.y + s.h * 0.38, w: s.w * 0.36, h: s.h * 0.34, title: 'Before', tint: 'highlight', p: f.between(1, 3) });
  const b = k.box({ key: 'to', x: s.x + s.w * 0.6, y: s.y + s.h * 0.38, w: s.w * 0.36, h: s.h * 0.34, kind: 'cloud', title: 'After', p: f.between(2.5, 4.5) });
  k.connect({ key: 'arrow', from: a, to: b, p: f.between(4.5, 5.5) });
}
