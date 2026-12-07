export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  k.sun({ key: 'sun', x: w * 0.85, y: h * 0.14, r: h * 0.06, p: f.between(0, 1) });
  k.cloud({ key: 'cloud', x: w * 0.55, y: h * 0.14, w: w * 0.2, rain: true, p: f.between(0.2, 1.4) });
  k.strata({ key: 'ground', x: w * 0.05, y: h * 0.42, w: w * 0.7, h: h * 0.55, p: f.between(0, 2.5), layers: [
    { h: 1, color: 'earth', label: 'topsoil', texture: 'soil' },
    { h: 1, color: 'sand', label: 'subsoil', texture: 'sand' },
    { h: 1.2, color: 'rock', label: 'bedrock', texture: 'rock' },
  ] });
  k.plant({ key: 'flower', kind: 'flower', x: w * 0.25, y: h * 0.42, h: h * 0.3, roots: 0.5, grow: f.between(0.5, 2.5) });
  k.plant({ key: 'tree', kind: 'tree', x: w * 0.55, y: h * 0.42, h: h * 0.36, roots: 0.4, grow: f.between(0.8, 2.8) });
  k.note({ key: 'root', x: w * 0.82, y: h * 0.62, text: 'roots', to: { x: w * 0.6, y: h * 0.52 }, p: f.between(1.5, 2.5) });
  k.mark('circle', { key: 'ring', x: w * 0.25, y: h * 0.28, r: h * 0.08, p: f.between(2, 2.8) });
}
