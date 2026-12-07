// Shot 6 (l08): exploded view pulling the five working groups apart along the vertical axis.
export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const u = h / 1080;
  const out = f.between(0.4, 2.4);
  const m = k.machine({
    key: 's6-exp', x: w * 0.44, y: h * 0.74, scale: u * 1.6, yaw: -32, pitch: 24, explode: out, p: f.between(0.2, 1.0),
    parts: [
      { id: 'case', kind: 'box', size: { w: 200, h: 36, d: 150 }, tint: 'iron' },
      { id: 'gear', kind: 'gear', size: { r: 52, h: 16, teeth: 12 }, at: [140, 0, 0], explode: [60, 0, 0], tint: 'copper' },
      { id: 'piston', kind: 'cylinder', size: { r: 54, h: 34 }, at: [0, 50, 0], explode: [0, 48, 0], tint: 'brass' },
      { id: 'liner', kind: 'cylinder', size: { r: 68, h: 110 }, at: [0, 90, 0], explode: [0, 118, 0], ghost: true, tint: 'glass' },
      { id: 'head', kind: 'box', size: { w: 150, h: 24, d: 130 }, at: [0, 158, 0], explode: [0, 184, 0], tint: 'steel' },
    ],
  });
  k.callout({ key: 's6-1', x: w * 0.74, y: h * 0.16, n: 1, text: 'head & valves', to: m.of('head', [75, 0, 0]), p: f.between(1.2, 2.0) });
  k.callout({ key: 's6-2', x: w * 0.74, y: h * 0.34, n: 2, text: 'cylinder liner', to: m.of('liner', [68, 0, 0]), p: f.between(1.7, 2.5) });
  k.callout({ key: 's6-3', x: w * 0.74, y: h * 0.54, n: 3, text: 'piston', to: m.of('piston', [54, 0, 0]), p: f.between(2.2, 3.0) });
  k.callout({ key: 's6-4', x: w * 0.74, y: h * 0.74, n: 4, text: 'timing gear', to: m.of('gear', [52, 0, 0]), p: f.between(2.7, 3.5) });
  k.callout({ key: 's6-5', x: w * 0.16, y: h * 0.54, n: 5, text: 'crankcase', to: m.of('case', [-60, 14, 0]), p: f.between(3.2, 4.0) });
}
