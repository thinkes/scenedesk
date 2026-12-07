// A small page with a box, a person and an arrow, so camera, light and air have something to act on.
export function draw(f) {
  const { kit } = f;
  kit.icon('star', { key: 'far', x: 80, y: 60, size: 40, z: 1.8, tone: 0.6 });
  const b = kit.box({ key: 'box', x: 40, y: 100, w: 150, h: 90, title: 'A box', size: 22, tint: 'highlight' });
  kit.connect({ key: 'arrow', from: b, to: { x: 270, y: 150 } });
  kit.person({ key: 'person', x: 300, y: 230, h: 110, pose: 'wave' });
  kit.mark('dot', { x: 300, y: 150, r: 6, key: 'subject' });
}
