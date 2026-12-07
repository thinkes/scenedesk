export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  k.headline({ key: 's1-h', text: 'ONE LINE. ONE FILM.', sub: 'BUILT FOR CLARITY', x: w / 2, y: h * 0.42, accent: 'accent', p: f.between(0.15, 0.9) });
}
