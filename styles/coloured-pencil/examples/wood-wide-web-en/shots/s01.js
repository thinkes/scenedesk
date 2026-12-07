// Shot 1 (hook, l01–l02): tall canopy blocking sunlight above a tiny shaded fir sapling that still keeps growing.
export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const s = k.safe;
  const ground = s.y + s.h * 0.68;
  k.sun({ key: 's1-sun', x: s.x + s.w * 0.86, y: s.y + s.h * 0.14, r: h * 0.058, z: 2.2, p: f.between(0.35, 1.4) });
  k.cloud({ key: 's1-cld', x: s.x + s.w * 0.24, y: s.y + s.h * 0.08, w: s.w * 0.17, z: 2.0, p: f.between(0.5, 1.6) });
  k.strata({ key: 's1-gnd', x: s.x, y: ground, w: s.w, h: s.h * 0.3, labels: false, p: f.between(0.4, 2.2), layers: [{ h: 1, color: 'moss', texture: 'soil' }, { h: 1.4, color: 'earth', texture: 'soil' }] });
  // big canopy trees casting shade
  k.plant({ key: 's1-t1', kind: 'tree', x: s.x + s.w * 0.25, y: ground, h: s.h * 0.52, roots: 0.35, grow: f.between(0.7, 2.8) });
  k.plant({ key: 's1-t2', kind: 'tree', x: s.x + s.w * 0.72, y: ground, h: s.h * 0.54, roots: 0.35, grow: f.between(1.2, 3.2) });
  // tiny shaded sapling in the middle, still growing
  const sap = k.plant({ key: 's1-sap', kind: 'sprout', x: w * 0.5, y: ground, h: s.h * 0.22, roots: 0.65, grow: f.between(2.2, 7.5) });
  k.note({ key: 's1-note', x: w * 0.5, y: s.y + s.h * 0.22, text: 'shaded sapling', align: 'center', to: { x: sap.x, y: ground - s.h * 0.12 }, p: f.between(2.8, 4.4) });
}
