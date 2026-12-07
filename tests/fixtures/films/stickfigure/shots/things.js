export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  k.crowd({ key: 'crowd', n: 12, x: w * 0.25, y: h * 0.8, w: w * 0.4, h: h * 0.5, highlight: 3, p: f.between(0, 2) });
  k.bubble({ key: 'bubble', x: w * 0.72, y: h * 0.2, w: w * 0.3, text: 'Would I choose this today?', tail: { x: w * 0.6, y: h * 0.4 }, size: 22, p: f.between(0, 1.5) });
  // Chinese wraps by character and the style's font covers it
  k.bubble({ key: 'bubble-zh', kind: 'thought', x: w * 0.72, y: h * 0.38, w: w * 0.24, text: '我已经付过钱了，所以我不能走。', tail: { x: w * 0.62, y: h * 0.5 }, size: 20, p: f.between(0, 1.5) });
  ['heart', 'bulb', 'clock', 'phone', 'coin', 'book', 'flag', 'house', 'question', 'check', 'warning'].forEach((name, i) => {
    k.icon(name, { key: `i${i}`, x: w * (0.5 + 0.06 * (i % 6)), y: h * (0.55 + 0.17 * Math.floor(i / 6)), size: h * 0.12, p: f.between(0, 2) });
  });
  k.mark('circle', { key: 'c', x: w * 0.12, y: h * 0.12, r: 30, p: f.between(0, 1) });
  k.mark('underline', { key: 'u', x: w * 0.3, y: h * 0.1, x2: w * 0.45, p: f.between(0, 1) });
  k.mark('arrow', { key: 'a', x: w * 0.45, y: h * 0.18, x2: w * 0.55, y2: h * 0.3, p: f.between(0, 1) });
  k.mark('cross', { key: 'x', x: w * 0.6, y: h * 0.1, size: 16, p: f.between(0, 1) });
  k.mark('bracket', { key: 'b', x: w * 0.94, y: h * 0.5, h: 80, p: f.between(0, 1) });
  k.mark('dot', { key: 'd', x: w * 0.04, y: h * 0.5, r: 10, p: f.between(0, 1) });
  k.mark('seal', { key: 's', x: w * 0.9, y: h * 0.1, size: 22, text: 'OK', p: f.between(0.5, 1.5) });
  k.text('label', 'A label', { x: w * 0.5, y: h * 0.45, size: 28, role: 'label', reveal: 'write', p: f.between(0, 2) });
}
