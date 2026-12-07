// Shot 5 (l07): 2:1 timing gear train — 16-tooth camshaft gear turning at half the speed of the 8-tooth crankshaft gear.
export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const u = h / 1080;
  const crank = f.lt * 48;
  const m = k.machine({
    key: 's5-gears', x: w * 0.46, y: h * 0.54, scale: u * 2.5, yaw: -18, pitch: 34, p: f.between(0.2, 1.3),
    parts: [
      { id: 'cam', kind: 'gear', size: { r: 86, h: 22, teeth: 16 }, at: [-56, 0, 0], rotate: [0, crank * 0.5, 0], tint: 'brass' },
      { id: 'crank', kind: 'gear', size: { r: 44, h: 22, teeth: 8 }, at: [74, 0, 0], rotate: [0, -crank + 22, 0], tint: 'steel' },
      { id: 'shaft1', kind: 'cylinder', size: { r: 10, h: 86 }, at: [-56, 0, 0], tint: 'iron' },
      { id: 'shaft2', kind: 'cylinder', size: { r: 8, h: 86 }, at: [74, 0, 0], tint: 'iron' },
    ],
  });
  const mesh = m.of('shaft1', [86, 0, 0]);
  k.detail({ key: 's5-det', x: mesh.x, y: mesh.y, r: h * 0.095, label: 'A', p: f.between(1.4, 2.6) });
  k.callout({ key: 's5-c1', x: w * 0.14, y: h * 0.24, n: 1, text: 'cam gear (1/2 speed)', to: m.of('shaft1', [-54, 18, 0]), p: f.between(1.6, 3.0) });
  k.callout({ key: 's5-c2', x: w * 0.78, y: h * 0.76, n: 2, text: 'crank gear (2 : 1)', to: m.of('shaft2', [32, -12, 0]), p: f.between(2.8, 4.2) });
}
