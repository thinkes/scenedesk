export function draw(f) {
  f.kit.mark('seal', { key: 'seal', x: f.size.w / 2, y: f.size.h / 2, size: 80, text: '福', p: f.between(1.5, 2.5, 'linear') });
}
