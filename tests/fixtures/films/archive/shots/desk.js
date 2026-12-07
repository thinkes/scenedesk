export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  k.document({ key: 'letter', kind: 'letter', x: w * 0.25, y: h * 0.5, w: w * 0.3, h: h * 0.75, rotate: -3, p: f.between(0, 0.8) });
  const ph = k.photo({ key: 'print', x: w * 0.62, y: h * 0.42, w: w * 0.3, h: h * 0.5, rotate: 4, caption: 'Harbour, 1912', p: f.between(0.3, 1.1) });
  k.document({ key: 'card', kind: 'card', x: w * 0.82, y: h * 0.8, w: w * 0.24, h: h * 0.28, rotate: -6, title: 'No. 1912/48', p: f.between(0.5, 1.2) });
  const a = k.pin({ key: 'pin-a', x: w * 0.25, y: h * 0.16, p: f.between(1, 1.3) });
  const b = k.pin({ key: 'pin-b', x: w * 0.62, y: h * 0.2, p: f.between(1.1, 1.4) });
  k.thread({ key: 'thread', from: a, to: b, p: f.between(1.3, 1.8) });
  k.tag({ key: 'tag', x: w * 0.42, y: h * 0.86, text: 'ARC-1912-048', tie: { x: w * 0.3, y: h * 0.78 }, p: f.between(1.2, 2) });
  k.tape({ key: 'tape', x: w * 0.75, y: h * 0.2, rotate: 35, p: f.between(1, 1.2) });
  k.stamp({ key: 'stamp', x: w * 0.25, y: h * 0.72, text: 'Received', size: 16, p: f.between(1.4, 2) });
  k.redact({ key: 'bar', x: w * 0.24, y: h * 0.42, w: w * 0.18, h: 10, rotate: -3, p: f.between(1.6, 2.2) });
  k.mark('circle', { key: 'ring', x: ph.picture.x, y: ph.picture.y, r: 40, p: f.between(1.8, 2.4) });
  k.label({ key: 'label', x: w * 0.6, y: h * 0.75, text: 'Port of entry', size: 14, p: f.between(1.5, 2.5) });
  k.loupe({ key: 'loupe', x: ph.picture.x - 20, y: ph.picture.y, r: 46, zoom: 2.2, p: f.between(2, 2.8) });
}
