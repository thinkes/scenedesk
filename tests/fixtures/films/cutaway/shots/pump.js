// A pump cut open: a hollow casing, a piston on its rod, an inlet and an outlet, and the water's path through it.
export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const s = h / 1080;
  const m = k.machine({
    key: 'pump', x: w * 0.42, y: h * 0.56, scale: s * 2.2, yaw: -28, pitch: 20, cut: f.between(0.5, 1.6), p: f.between(0, 1.2), hidden: true,
    parts: [
      { id: 'casing', kind: 'cylinder', size: { r: 70, h: 160 }, wall: 10, cut: true, tint: 'steel' },
      { id: 'piston', kind: 'cylinder', size: { r: 58, h: 30 }, at: [0, 20 + 30 * Math.sin(f.lt * 2), 0], tint: 'brass' },
      { id: 'rod', kind: 'cylinder', size: { r: 8, h: 140 }, at: [0, 100 + 30 * Math.sin(f.lt * 2), 0], tint: 'iron' },
      { id: 'inlet', kind: 'cylinder', size: { r: 16, h: 70 }, at: [-95, -50, 0], rotate: [0, 0, 90], tint: 'steel' },
      { id: 'outlet', kind: 'box', size: { w: 60, h: 26, d: 26 }, at: [100, -50, 0], tint: 'steel' },
    ],
  });
  const a = m.of('inlet', [0, 40, 0]);
  const b = m.of('casing', [0, -50, 0]);
  const c = m.of('outlet', [40, 0, 0]);
  k.flow({ key: 'water', path: [[a.x, a.y], [b.x, b.y], [c.x, c.y]], t: f.lt, p: f.between(1.2, 2.2), color: 'cold' });
  k.callout({ key: 'c1', x: w * 0.75, y: h * 0.2, n: 1, text: 'piston', to: m.of('piston', [0, 15, 0]), p: f.between(1.5, 2.4) });
  k.callout({ key: 'c2', x: w * 0.1, y: h * 0.42, text: 'inlet', to: a, end: 'arrow', align: 'left', p: f.between(1.6, 2.6) });
  k.dimension({ key: 'd1', from: m.of('casing', [-70, -80, 0]), to: m.of('casing', [70, -80, 0]), offset: h * 0.08, text: '140 mm', p: f.between(2, 2.8) });
  k.titleBlock({ key: 'tb', title: 'Pump', sub: 'section A–A', n: '1/3', p: f.between(0, 1) });
}
