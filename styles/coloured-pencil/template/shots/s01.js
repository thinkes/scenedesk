// The starter's shot: the ground cut open, a seedling growing from it with its roots, the sun above. Outlines come
// first, then the colour, layer by layer; laid out from the frame, so it holds in every format. Each call needs a key.
export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const s = k.safe;
  const ground = s.y + s.h * 0.45;
  k.sun({ key: 'sun', x: s.x + s.w * 0.85, y: s.y + s.h * 0.15, r: h * 0.06, p: f.between(0, 1.5) });
  k.strata({ key: 'section', x: s.x + s.w * 0.05, y: ground, w: s.w * 0.7, h: s.h * 0.55, p: f.between(0.5, 4), layers: [
    { h: 1, color: 'earth', label: 'soil', texture: 'soil' },
    { h: 1, color: 'rock', label: 'rock', texture: 'rock' },
  ] });
  k.plant({ key: 'seedling', kind: 'sprout', x: s.x + s.w * 0.4, y: ground, h: s.h * 0.3, roots: 0.6, grow: f.between(2, 5) });
}
