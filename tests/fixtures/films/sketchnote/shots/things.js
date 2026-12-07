const NAMES = ['bulb', 'book', 'gear', 'target', 'chat', 'clock', 'heart', 'star', 'magnifier', 'key', 'rocket', 'mountain', 'check', 'cross', 'question', 'warning', 'flag', 'pencil', 'calendar', 'chart', 'coin', 'house', 'globe', 'cloud', 'lightning', 'trophy', 'people', 'idea'];

export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  NAMES.forEach((name, i) => {
    k.icon(name, { key: `i${i}`, x: w * (0.08 + 0.12 * (i % 8)), y: h * (0.12 + 0.2 * Math.floor(i / 8)), size: h * 0.12, p: f.between(0, 2) });
  });
  k.number({ key: 'n1', x: w * 0.06, y: h * 0.92, n: 1, p: f.between(0, 1) });
  k.number({ key: 'n2', x: w * 0.13, y: h * 0.92, n: 2, fill: false, p: f.between(0, 1) });
  k.divider({ key: 'd1', x: w * 0.2, y: h * 0.9, w: w * 0.2, kind: 'wave', p: f.between(0, 1) });
  k.divider({ key: 'd2', x: w * 0.2, y: h * 0.96, w: w * 0.2, kind: 'dots', p: f.between(0, 1) });
  k.mark('circle', { key: 'c', x: w * 0.5, y: h * 0.92, r: 20, p: f.between(0, 1) });
  k.mark('underline', { key: 'u', x: w * 0.56, y: h * 0.95, x2: w * 0.66, double: true, p: f.between(0, 1) });
  k.mark('bracket', { key: 'br', x: w * 0.7, y: h * 0.9, h: 40, p: f.between(0, 1) });
  k.mark('cross', { key: 'x', x: w * 0.76, y: h * 0.92, size: 10, p: f.between(0, 1) });
  k.mark('star', { key: 'st', x: w * 0.82, y: h * 0.92, r: 14, p: f.between(0, 1) });
  k.mark('seal', { key: 'seal', x: w * 0.92, y: h * 0.88, size: 14, text: 'YES', p: f.between(0.5, 1.5) });
  k.person({ key: 'p1', x: w * 0.42, y: h * 0.98, h: h * 0.2, pose: 'wave', mood: 'surprised', p: f.between(0, 1.5) });
}
