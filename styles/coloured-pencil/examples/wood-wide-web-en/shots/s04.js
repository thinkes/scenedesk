// Shot 4 (l06): the underground trade — carbon sugars down from leaves, water and phosphorus up from soil.
export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const cx = w * 0.5;
  const cy = h * 0.52;
  k.leaf({ key: 's4-leaf', x: cx - h * 0.12, y: cy - h * 0.28, size: h * 0.22, angle: -18, color: 'leaf', p: f.between(0.5, 2.2) });
  // right arc going down: sugars from leaves to roots
  k.mark('arrow', { key: 's4-down', x: cx + h * 0.14, y: cy - h * 0.2, x2: cx + h * 0.14, y2: cy + h * 0.18, bow: -0.35, color: 'accent', p: f.between(1.6, 3.2) });
  k.note({ key: 's4-nt1', x: cx + h * 0.34, y: cy - h * 0.04, text: 'Carbon sugars down', to: { x: cx + h * 0.24, y: cy - h * 0.02 }, p: f.between(2.2, 3.8) });
  k.water({ key: 's4-wat', x: cx - h * 0.28, y: cy + h * 0.22, w: h * 0.56, h: h * 0.12, t: f.lt, p: f.between(3.0, 4.6) });
  // the minerals are the soil's grain: the arrows carry the trade, and are what is heard
  k.stipple({ key: 's4-min', x: cx - h * 0.24, y: cy + h * 0.18, w: h * 0.48, h: h * 0.12, n: 24, r: 3.5, color: 'ochre', p: f.between(3.4, 5.0), sound: null });
  // left arc going up: water and phosphorus from fungi to tree
  k.mark('arrow', { key: 's4-up', x: cx - h * 0.14, y: cy + h * 0.18, x2: cx - h * 0.14, y2: cy - h * 0.2, bow: -0.35, color: 'water', p: f.between(3.8, 5.4) });
  k.note({ key: 's4-nt2', x: cx - h * 0.34, y: cy + h * 0.04, text: 'Water & phosphorus up', align: 'right', to: { x: cx - h * 0.24, y: cy + h * 0.02 }, p: f.between(4.4, 6.0) });
}
