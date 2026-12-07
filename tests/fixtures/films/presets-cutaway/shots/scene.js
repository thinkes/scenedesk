// A small machine on the drafting grid, cut open, with a far gear behind it, so camera, light and air have something
// to act on.
export function draw(f) {
  const { kit } = f;
  kit.machine({ key: 'far', x: 110, y: 110, z: 1.8, scale: 0.35, yaw: -20, pitch: 35, parts: [
    { id: 'gear', kind: 'gear', size: { r: 80, h: 22, teeth: 14 }, rotate: [0, f.t * 30, 0], tint: 'brass' },
  ] });
  kit.machine({ key: 'pump', x: 300, y: 160, scale: 0.42, yaw: -28, pitch: 20, cut: 1, parts: [
    { id: 'casing', kind: 'cylinder', size: { r: 70, h: 160 }, wall: 10, cut: true, tint: 'steel' },
    { id: 'piston', kind: 'cylinder', size: { r: 58, h: 30 }, at: [0, 20, 0], tint: 'brass' },
  ] });
  kit.mark('dot', { x: 300, y: 150, r: 6, key: 'subject' });
}
