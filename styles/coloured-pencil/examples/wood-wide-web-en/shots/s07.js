// Shot 7 (l09–l10): returning to the sunlit forest whole — canopy above, living fungal web beneath.
export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const s = k.safe;
  const ground = s.y + s.h * 0.62;
  k.sun({ key: 's7-sun', x: s.x + s.w * 0.86, y: s.y + s.h * 0.14, r: h * 0.06, z: 2.2, p: f.between(0.2, 1.4) });
  k.cloud({ key: 's7-cld', x: s.x + s.w * 0.22, y: s.y + s.h * 0.07, w: s.w * 0.17, rain: true, z: 2.0, p: f.between(0.5, 1.8) });
  k.strata({
    key: 's7-st', x: s.x, y: ground, w: s.w, h: s.h * 0.36, labels: false, p: f.between(0.4, 2.8),
    layers: [{ h: 0.8, color: 'moss', texture: 'soil' }, { h: 1.5, color: 'earth', texture: 'soil' }, { h: 1.1, color: 'rock', texture: 'rock' }],
  });
  k.plant({ key: 's7-t1', kind: 'tree', x: s.x + s.w * 0.22, y: ground, h: s.h * 0.46, roots: 0.48, grow: f.between(0.8, 3.0) });
  k.plant({ key: 's7-sap', kind: 'sprout', x: w * 0.5, y: ground, h: s.h * 0.28, roots: 0.72, grow: f.between(1.4, 4.0) });
  k.plant({ key: 's7-t2', kind: 'tree', x: s.x + s.w * 0.78, y: ground, h: s.h * 0.5, roots: 0.46, grow: f.between(1.0, 3.4) });
  const wp = f.between(3.2, 6.4);
  if (wp > 0) {
    const wy = ground + s.h * 0.14;
    k.stroke([[s.x + s.w * 0.22, wy], [s.x + s.w * 0.36, wy + h * 0.04], [w * 0.5, wy], [s.x + s.w * 0.64, wy + h * 0.04], [s.x + s.w * 0.78, wy]], { key: 's7-web', color: 'sun', width: Math.max(3, h * 0.0045), progress: wp });
    k.stipple({ key: 's7-dots', x: s.x + s.w * 0.18, y: wy - h * 0.03, w: s.w * 0.64, h: h * 0.1, n: 28, r: 3, color: 'sun', p: wp });
  }
  k.mark('seal', { key: 's7-seal', x: w * 0.5, y: s.y + s.h * 0.15, size: h * 0.08, text: 'WEB', p: f.between(7.4, 8.8) });
}
