// Shot 8 (l10): exploded engine closes back together into steady, unbroken rotation.
export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const u = h / 1080;
  const apart = 1 - f.between(0.2, 2.4);
  const py = 10 + 26 * Math.sin(f.lt * 3.0);
  k.machine({
    key: 's8-eng', x: w * 0.48, y: h * 0.6, scale: u * 2.3, yaw: -28, pitch: 22, explode: apart, cut: 1 - apart, hidden: true,
    parts: [
      { id: 'case', kind: 'box', size: { w: 190, h: 32, d: 140 }, at: [0, -96, 0], explode: [0, -60, 0], tint: 'iron' },
      { id: 'cyl', kind: 'cylinder', size: { r: 72, h: 160 }, wall: 11, cut: true, tint: 'steel' },
      { id: 'piston', kind: 'cylinder', size: { r: 58, h: 34 }, at: [0, py, 0], explode: [0, 50, 0], tint: 'brass' },
      { id: 'plug', kind: 'cylinder', size: { r: 10, h: 32 }, at: [0, 96, 0], explode: [0, 120, 0], tint: 'copper' },
      { id: 'flywheel', kind: 'gear', size: { r: 68, h: 24, teeth: 16 }, at: [145, -70, 0], rotate: [0, f.lt * 60, 0], explode: [70, 0, 0], tint: 'brass' },
    ],
  });
  k.mark('seal', { key: 's8-seal', x: w * 0.84, y: h * 0.22, size: h * 0.068, text: '720 DEG', p: f.between(3.4, 4.6) });
}
