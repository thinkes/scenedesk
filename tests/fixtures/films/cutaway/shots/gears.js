// Two gears in mesh, turning; a detail circle on the mesh; a spring; marks.
export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const s = h / 1080;
  const turn = f.lt * 40;
  const m = k.machine({
    key: 'gears', x: w * 0.45, y: h * 0.5, scale: s * 2.4, yaw: -20, pitch: 35, p: f.between(0, 1.5),
    parts: [
      { id: 'big', kind: 'gear', size: { r: 80, h: 22, teeth: 16 }, at: [-58, 0, 0], rotate: [0, turn, 0], tint: 'brass' },
      { id: 'small', kind: 'gear', size: { r: 42, h: 22, teeth: 9 }, at: [66, 0, 0], rotate: [0, -turn * 1.78 + 10, 0], tint: 'steel' },
      { id: 'axle', kind: 'cylinder', size: { r: 9, h: 80 }, at: [-58, 0, 0], tint: 'iron' },
      { id: 'ball', kind: 'sphere', size: { r: 22 }, at: [-58, 55, 0], tint: 'copper' },
    ],
  });
  const mesh = m.of('small', [-42, 0, 0]);
  k.detail({ key: 'det', x: mesh.x, y: mesh.y, r: h * 0.09, label: 'A', p: f.between(1.2, 2) });
  k.spring({ key: 'spring', from: [w * 0.8, h * 0.25], to: [w * 0.8, h * 0.7], coils: 7, p: f.between(0.5, 1.6) });
  k.mark('seal', { key: 'seal', x: w * 0.85, y: h * 0.85, size: h * 0.05, text: 'ok', p: f.between(1.5, 2.2) });
  k.mark('arrow', { key: 'arrow', x: w * 0.15, y: h * 0.15, x2: w * 0.28, y2: h * 0.3, p: f.between(1, 1.6) });
  k.mark('circle', { key: 'ring', x: w * 0.2, y: h * 0.75, r: h * 0.07, p: f.between(1.2, 1.9) });
}
