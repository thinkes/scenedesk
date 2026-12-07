// The starter's shot: far ranges in indigo, a nearer ridge, a pine, a figure walking, all drawn by code with the
// scenery helpers (each needs a key). Depth z: 1 is the subject plane; larger is farther and paler.
export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  k.mountains({ key: 'far', x: w * 0.5, y: h * 0.62, w: w * 1.9, h: h * 0.4, z: 3, tone: 0.55, peaks: 5, color: k.tokens.indigo });
  k.mountains({ key: 'near', x: w * 0.3, y: h * 1.02, w: w * 1.2, h: h * 0.34, z: 1.4, tone: 0.85, peaks: 2, cun: 1.2 });
  k.tree({ kind: 'pine', key: 'pine', x: w * 0.14, y: h * 0.93, h: h * 0.56, z: 1 });
  k.figure({ key: 'walker', x: w * 0.62, y: h * 0.9, h: h * 0.24, pose: 'walk', t: f.lt, staff: true });
}
