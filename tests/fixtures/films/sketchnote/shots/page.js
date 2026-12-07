export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  k.banner({ key: 'banner', x: w * 0.5, y: h * 0.13, text: 'Deep Work', size: 22, p: f.between(0, 1.2) });
  const a = k.box({ key: 'a', x: w * 0.06, y: h * 0.3, w: w * 0.36, h: h * 0.3, title: 'Focus', size: 20, tint: 'highlight', p: f.between(0.2, 1.6) });
  const b = k.box({ key: 'b', x: w * 0.58, y: h * 0.3, w: w * 0.36, h: h * 0.3, kind: 'cloud', title: 'Distraction', size: 18, p: f.between(0.4, 1.8) });
  k.connect({ key: 'ab', from: a, to: b, p: f.between(1, 2) });
  k.bullets({ key: 'list', x: w * 0.1, y: h * 0.72, items: ['one task', 'one hour', 'no phone'], size: 16, marker: 'check', p: f.between(0.5, 2.5) });
  k.person({ key: 'me', x: w * 0.76, y: h * 0.95, h: h * 0.3, pose: 'cheer', p: f.between(0.5, 2) });
  k.mark('highlight', { key: 'hl', x: w * 0.6, y: h * 0.66, x2: w * 0.92, h: 18, p: f.between(1, 2) });
  k.text('note', 'the hard part', { x: w * 0.76, y: h * 0.66, size: 16, role: 'label', reveal: 'write', p: f.between(1.2, 2.2) });
}
