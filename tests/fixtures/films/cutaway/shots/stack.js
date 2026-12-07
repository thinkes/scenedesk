// An exploded stack: a base, a cone, a ghosted cover, a box, pulled apart along the vertical and put back.
export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const s = h / 1080;
  const out = Math.sin(Math.min(1, f.lt / 2.4) * Math.PI);
  const m = k.machine({
    key: 'stack', x: w * 0.5, y: h * 0.62, scale: s * 2, yaw: -35, pitch: 25, explode: out, p: f.between(0, 1),
    parts: [
      { id: 'base', kind: 'box', size: { w: 220, h: 24, d: 160 }, tint: 'iron' },
      { id: 'cone', kind: 'cone', size: { r1: 60, r2: 20, h: 70 }, at: [0, 47, 0], explode: [0, 60, 0], tint: 'copper' },
      { id: 'cover', kind: 'cylinder', size: { r: 75, h: 110 }, at: [0, 67, 0], explode: [0, 140, 0], ghost: true, tint: 'glass' },
      { id: 'cap', kind: 'box', size: { w: 60, h: 20, d: 60 }, at: [0, 132, 0], explode: [0, 220, 0], tint: 'steel' },
    ],
  });
  k.callout({ key: 'c3', x: w * 0.82, y: h * 0.3, n: 3, text: 'cover', to: m.of('cover', [75, 0, 0]), p: f.between(1, 2) });
}
