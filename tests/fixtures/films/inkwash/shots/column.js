// A column of vertical writing, written from 1.0 s to 2.0 s.
export function draw(f) {
  f.kit.text('column', '焉知非福', { x: 240, y: 135, size: 44, role: 'label', vertical: true, reveal: 'write', p: f.between(1, 2, 'linear') });
}
