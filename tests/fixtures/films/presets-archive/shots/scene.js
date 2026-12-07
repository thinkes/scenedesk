// A small table with a letter, a print and a pin, so camera, light and air have something to act on.
export function draw(f) {
  const { kit } = f;
  kit.document({ key: 'far', kind: 'card', x: 80, y: 60, w: 90, h: 60, rotate: 5, z: 1.8, enter: 'none' });
  kit.document({ key: 'letter', kind: 'letter', x: 150, y: 160, w: 140, h: 190, rotate: -3, enter: 'none' });
  kit.photo({ key: 'print', x: 330, y: 140, w: 150, h: 120, rotate: 4, enter: 'none' });
  kit.pin({ key: 'pin', x: 300, y: 150 });
  kit.mark('dot', { x: 300, y: 150, r: 6, key: 'subject' });
}
