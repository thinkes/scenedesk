// Shot 6 (l08): inside a plant cell cut open — chloroplast making sugars that feed both canopy and soil.
export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const s = k.safe;
  const c = k.cell({ key: 's6-cell', kind: 'plant', x: w * 0.45, y: h * 0.54, r: h * 0.28, p: f.between(0.25, 3.8) });
  k.leaf({ key: 's6-leaf', x: s.x + s.w * 0.06, y: s.y + s.h * 0.2, size: h * 0.14, angle: -20, p: f.between(0.5, 2.0) });
  k.note({ key: 's6-n1', x: s.x + s.w * 0.74, y: s.y + s.h * 0.28, text: 'chloroplast', to: { x: c.x + c.r * 0.55, y: c.y - c.r * 0.4 }, p: f.between(2.2, 3.6) });
  k.note({ key: 's6-n2', x: s.x + s.w * 0.74, y: s.y + s.h * 0.52, text: 'cell wall', to: { x: c.x + c.r * 1.18, y: c.y }, p: f.between(3.0, 4.4) });
  k.note({ key: 's6-n3', x: s.x + s.w * 0.74, y: s.y + s.h * 0.76, text: 'water vacuole', to: { x: c.x + c.r * 0.25, y: c.y + c.r * 0.25 }, p: f.between(3.8, 5.2) });
}
