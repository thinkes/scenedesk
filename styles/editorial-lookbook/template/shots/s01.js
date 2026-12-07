export function draw(f) {
  const k = f.kit;
  const s = k.safe;
  k.masthead({ key: 's1-m', title: 'SERIES 01', issue: 'NO. 01', season: 'COLLECTION', p: f.between(0.1, 0.7) });
  k.plate({ key: 's1-p', x: s.x, y: s.y + s.h * 0.13, w: s.w * 0.45, h: s.h * 0.74, number: 'FIG. 01', caption: 'Edition piece', p: f.between(0.3, 1.3) });
  k.spec({ key: 's1-sp', x: s.x + s.w * 0.52, y: s.y + s.h * 0.48, w: s.w * 0.44, items: [{ label: 'Material', value: 'Stoneware' }, { label: 'Edition', value: '250 pieces' }], p: f.between(1.0, 2.2) });
}
