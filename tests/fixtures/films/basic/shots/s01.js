export function draw(f) {
  f.kit.wash({ x: 200, y: 600, w: 1500, h: 300, alpha: 0.4 });
  f.kit.text('s01-title', 'The border', { x: 960, y: 300, size: 96, role: 'title' });
  f.kit.stroke([[300, 800], [900, 760], [1600, 820]], { width: 12, progress: f.between(0, 'l01@horse') });
}
