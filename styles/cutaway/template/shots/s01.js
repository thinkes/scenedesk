// The starter's shot: a pump drawn part by part, cut open, the water traced through it, one part named. Laid out
// from the frame and its safe area, so it holds in every format. Each call needs a key.
export function draw(f) {
  const k = f.kit;
  const { h } = k.size;
  const s = k.safe;
  const m = k.machine({
    key: 'pump', x: s.x + s.w * 0.42, y: s.y + s.h * 0.6, scale: (Math.min(s.w, s.h) / 1000) * 2.8, yaw: -28, pitch: 20,
    p: f.between(0, 2), cut: f.between(2.5, 3.5), hidden: true,
    parts: [
      { id: 'casing', kind: 'cylinder', size: { r: 70, h: 160 }, wall: 10, cut: true, tint: 'steel' },
      { id: 'piston', kind: 'cylinder', size: { r: 58, h: 30 }, at: [0, 20, 0], tint: 'brass' },
      { id: 'inlet', kind: 'cylinder', size: { r: 16, h: 70 }, at: [-95, -50, 0], rotate: [0, 0, 90], tint: 'steel' },
      { id: 'outlet', kind: 'box', size: { w: 60, h: 26, d: 26 }, at: [100, -50, 0], tint: 'steel' },
    ],
  });
  const a = m.of('inlet', [0, 40, 0]);
  const b = m.of('casing', [0, -50, 0]);
  const c = m.of('outlet', [40, 0, 0]);
  k.flow({ key: 'water', path: [[a.x, a.y], [b.x, b.y], [c.x, c.y]], t: f.lt, color: 'cold', p: f.between(4, 5.5) });
  k.callout({ key: 'piston', x: s.x + s.w * 0.82, y: s.y + s.h * 0.2, n: 1, text: 'piston', to: m.of('piston', [40, 15, 0]), size: h * 0.036, p: f.between(5, 6.5) });
}
