// The starter's shot: one person on a line to stand on, saying hello. Depth z: 1 is the subject plane; larger is
// farther and paler. Everything is drawn by code with the style's kit (each call needs a key).
export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  k.ground({ key: 'ground', y: h * 0.88, w: w * 1.5 });
  k.figure({ key: 'person', x: w * 0.5, y: h * 0.88, h: h * 0.5, pose: 'wave', mood: 'happy', t: f.lt });
}
