// Breaks the rule on purpose: render(t) must not call Math.random (the value is not used, so only the
// random check notices).
export function draw(f) {
  Math.random();
  f.kit.text('s02-label', 'The horse runs', { x: 240, y: 135, size: 32 });
}
