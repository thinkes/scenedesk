export function draw(f) {
  f.kit.wash({ x: 40, y: 160, w: 400, h: 80, alpha: 0.4 });
  f.kit.text('s01-title', 'The border', { x: 240, y: 70, size: 40, role: 'title' });
  f.kit.stroke([[60, 200], [240, 190], [420, 205]], { width: 6, progress: f.between(0, 'l01@horse') });
}
