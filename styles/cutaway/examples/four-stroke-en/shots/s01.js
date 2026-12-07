// Shot 1 (hook, l01–l02): closed cylinder drawn part by part, then cut open to reveal the piston inside.
export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const s = k.safe;
  const u = h / 1080;
  k.titleBlock({ key: 's1-tb', title: 'Four-Stroke Cycle', sub: 'Otto, 1876 · Section A–A', n: '1/4', w: s.w * 0.36, p: f.between(0.35, 1.5) });
  const m = k.machine({
    key: 's1-eng', x: w * 0.48, y: h * 0.58, scale: u * 2.5, yaw: -28, pitch: 20,
    p: f.between(0.4, 2.8), cut: f.between(10.8, 12.8), hidden: true,
    parts: [
      { id: 'cyl', kind: 'cylinder', size: { r: 72, h: 170 }, wall: 11, cut: true, tint: 'steel' },
      { id: 'piston', kind: 'cylinder', size: { r: 58, h: 34 }, at: [0, 20 + 28 * Math.sin(f.lt * 2.4), 0], tint: 'brass' },
      { id: 'rod', kind: 'cylinder', size: { r: 8, h: 110 }, at: [0, -50 + 28 * Math.sin(f.lt * 2.4), 0], tint: 'iron' },
      { id: 'plug', kind: 'cylinder', size: { r: 10, h: 36 }, at: [0, 96, 0], tint: 'copper' },
    ],
  });
  k.callout({ key: 's1-c1', x: w * 0.76, y: h * 0.32, n: 1, text: 'cylinder', to: m.of('cyl', [72, 40, 0]), p: f.between(3.2, 4.4) });
  k.callout({ key: 's1-c2', x: w * 0.76, y: h * 0.58, n: 2, text: 'piston', to: m.of('piston', [44, 0, 0]), p: f.between(11.6, 12.8) });
}
