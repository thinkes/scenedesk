// The end card of the fictional channel "Lantern Hour". A shot module, like the title card: it paints only
// text, through the style kit, laid out by the frame's size. When the profile sets labels.aiGenerated, the card
// says so (and the delivered MP4 carries the same words in its comment tag).
export function draw(f) {
  const { w, h } = f.size;
  const s = Math.min(w, h) / 1080;
  f.kit.text('card-end', 'Thank you for watching', { x: w / 2, y: h * 0.45, size: 88 * s, role: 'title' });
  f.kit.text('card-end-line', 'Lantern Hour', { x: w / 2, y: h * 0.45 + 120 * s, size: 46 * s, role: 'label' });
  if (f.labels?.aiGenerated) f.kit.text('card-end-label', f.labels.aiGenerated, { x: w / 2, y: h * 0.82, size: 30 * s, role: 'label' });
}
