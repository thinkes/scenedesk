// A small cut-open ground with a plant and the sun, so camera, light and air have something to act on.
export function draw(f) {
  const { kit } = f;
  kit.sun({ key: 'sun', x: 80, y: 50, r: 22, z: 1.8 });
  kit.strata({ key: 'ground', x: 20, y: 170, w: 440, h: 90, labels: false, layers: [{ h: 1, color: 'earth', texture: 'soil' }, { h: 1, color: 'rock' }] });
  kit.plant({ key: 'plant', kind: 'flower', x: 300, y: 170, h: 90, roots: 0.4 });
  kit.mark('dot', { x: 300, y: 150, r: 6, key: 'subject' });
}
