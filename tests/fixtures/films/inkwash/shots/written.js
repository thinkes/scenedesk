// A label on screen for the whole film, written slowly from 0.5 s to 4.5 s: at the middle of its time on screen it
// is only half written.
export function draw(f) {
  f.kit.text('written-1', 'Nine in ten', { x: 240, y: 135, size: 30, role: 'label', reveal: 'write', p: f.between(0.5, 4.5, 'linear') });
}
