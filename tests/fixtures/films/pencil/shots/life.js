export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  k.water({ key: 'sea', x: 0, y: h * 0.78, w, h: h * 0.22, t: f.lt, p: f.between(0, 1) });
  k.cell({ key: 'animal', x: w * 0.2, y: h * 0.4, r: h * 0.16, p: f.between(0, 2) });
  k.cell({ key: 'plant', kind: 'plant', x: w * 0.52, y: h * 0.4, r: h * 0.14, p: f.between(0.3, 2.3) });
  k.leaf({ key: 'leaf', x: w * 0.72, y: h * 0.3, size: h * 0.22, angle: -20, p: f.between(0.5, 1.8) });
  k.cycle({ key: 'cycle', x: w * 0.85, y: h * 0.55, r: h * 0.12, n: 3, p: f.between(0.6, 2.2) });
  k.stipple({ key: 'seeds', x: w * 0.05, y: h * 0.66, w: w * 0.4, h: h * 0.08, n: 30, r: 3, color: 'ochre', p: f.between(0.8, 2) });
  k.colour({ key: 'patch', shape: { x: w * 0.62, y: h * 0.62, w: w * 0.12, h: h * 0.1 }, color: 'violet', p: f.between(1, 2) });
  k.mark('seal', { key: 'seal', x: w * 0.92, y: h * 0.15, size: h * 0.06, text: 'OK', p: f.between(1.5, 2.2) });
  k.mark('arrow', { key: 'a', x: w * 0.3, y: h * 0.12, x2: w * 0.45, y2: h * 0.2, p: f.between(1, 1.5) });
}
