// A small scene with near and far layers, so camera, light and air have something to act on.
export function draw(f) {
  const { kit } = f;
  kit.wash({ x: 0, y: 150, w: 480, h: 120, tone: 0.18, z: 2.2, key: 'far' });
  kit.stroke([[40, 190], [140, 120], [240, 180], [360, 110], [460, 170]], { width: 6, tone: 0.5, z: 1.8, key: 'ridge' });
  kit.stroke([[250, 210], [300, 140], [350, 210]], { width: 9, tone: 0.95, key: 'peak' });
  kit.mark('dot', { x: 300, y: 150, r: 8, key: 'subject' });
}
