// A small scene with a person and a line to stand on, so camera, light and air have something to act on.
export function draw(f) {
  const { kit } = f;
  kit.ground({ key: 'ground', y: 200, w: 520 });
  kit.stroke([[40, 150], [140, 110], [240, 140], [360, 100], [460, 130]], { width: 4, tone: 0.5, z: 1.8, key: 'ridge' });
  kit.figure({ key: 'person', x: 300, y: 200, h: 110, pose: 'wave', t: f.lt });
  kit.mark('dot', { x: 300, y: 150, r: 6, key: 'subject' });
}
