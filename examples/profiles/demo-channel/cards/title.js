// The title card of the fictional channel "Lantern Hour". A shot module: draw(f) paints one frame, and it
// paints only text, through the style kit, laid out by the frame's size so it holds in 16:9, 9:16 and 1:1.
export function draw(f) {
  const { w, h } = f.size;
  const s = Math.min(w, h) / 1080;
  f.kit.text('card-title', 'Lantern Hour', { x: w / 2, y: h * 0.46, size: 120 * s, role: 'title' });
  f.kit.text('card-title-line', 'short films about how things work', { x: w / 2, y: h * 0.46 + 140 * s, size: 40 * s, role: 'label' });
}
