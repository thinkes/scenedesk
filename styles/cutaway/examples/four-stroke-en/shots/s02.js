// Shot 2 (l03): Stroke 1, Intake — intake valve opens with coil spring, piston drops, cool air-fuel mist flows in.
export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const u = h / 1080;
  const drop = Math.min(1, f.lt / 4.2);
  const py = 42 - drop * 76;
  const m = k.machine({
    key: 's2-eng', x: w * 0.48, y: h * 0.58, scale: u * 2.6, yaw: -28, pitch: 20, cut: 1, hidden: true,
    parts: [
      { id: 'cyl', kind: 'cylinder', size: { r: 72, h: 170 }, wall: 11, cut: true, tint: 'steel' },
      { id: 'piston', kind: 'cylinder', size: { r: 58, h: 34 }, at: [0, py, 0], tint: 'brass' },
      { id: 'inlet', kind: 'cylinder', size: { r: 18, h: 80 }, at: [-102, 56, 0], rotate: [0, 0, 90], tint: 'steel' },
      { id: 'valve', kind: 'cone', size: { r1: 20, r2: 6, h: 18 }, at: [-34, 62, 0], tint: 'copper' },
    ],
  });
  const a = m.of('inlet', [0, 44, 0]);
  const b = m.of('cyl', [-24, 56, 0]);
  const c = m.of('cyl', [0, py + 24, 0]);
  k.flow({ key: 's2-air', path: [[a.x, a.y], [b.x, b.y], [c.x, c.y]], t: f.lt, color: 'cold', p: f.between(0.8, 2.2) });
  // valve spring above intake valve
  const vt = m.of('valve', [0, 14, 0]);
  k.spring({ key: 's2-sp', from: [vt.x, vt.y - h * 0.13], to: [vt.x, vt.y], coils: 6, r: h * 0.012, p: f.between(0.5, 1.4) });
  k.callout({ key: 's2-c1', x: w * 0.74, y: h * 0.24, n: 1, text: 'intake valve', to: m.of('valve', [0, 6, 0]), p: f.between(1.2, 2.4) });
  k.callout({ key: 's2-c2', x: w * 0.74, y: h * 0.56, n: 2, text: 'air + fuel in', to: c, p: f.between(2.4, 3.6) });
}
