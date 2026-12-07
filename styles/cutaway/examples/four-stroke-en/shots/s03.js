// Shot 3 (l04): Stroke 2, Compression — both valves shut, rising piston squeezes the mixture tight (10 : 1).
export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const u = h / 1080;
  const rise = Math.min(1, f.lt / 3.8);
  const py = -34 + rise * 78;
  const m = k.machine({
    key: 's3-eng', x: w * 0.48, y: h * 0.58, scale: u * 2.6, yaw: -28, pitch: 20, cut: 1, hidden: true,
    parts: [
      { id: 'cyl', kind: 'cylinder', size: { r: 72, h: 170 }, wall: 11, cut: true, tint: 'steel' },
      { id: 'piston', kind: 'cylinder', size: { r: 58, h: 34 }, at: [0, py, 0], tint: 'brass' },
      { id: 'charge', kind: 'cylinder', size: { r: 55, h: Math.max(14, 72 - rise * 52) }, at: [0, 74 - Math.max(14, 72 - rise * 52) / 2, 0], ghost: true, tint: 'glass' },
      { id: 'v1', kind: 'cone', size: { r1: 18, r2: 6, h: 16 }, at: [-32, 74, 0], tint: 'copper' },
      { id: 'v2', kind: 'cone', size: { r1: 18, r2: 6, h: 16 }, at: [32, 74, 0], tint: 'copper' },
    ],
  });
  const top = m.of('cyl', [-72, 74, 0]);
  const bot = m.of('cyl', [-72, -34, 0]);
  k.dimension({ key: 's3-dim', from: bot, to: top, offset: -h * 0.1, text: '10 : 1 ratio', p: f.between(1.4, 3.0) });
  k.callout({ key: 's3-c1', x: w * 0.76, y: h * 0.28, n: 1, text: 'valves closed', to: m.of('v2', [0, 6, 0]), p: f.between(0.6, 1.8) });
  k.callout({ key: 's3-c2', x: w * 0.76, y: h * 0.52, n: 2, text: 'compressed gas', to: m.of('charge', [30, 0, 0]), p: f.between(2.2, 3.4) });
}
