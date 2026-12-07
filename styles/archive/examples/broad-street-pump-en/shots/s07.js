// Shot 7 (l08–l09): St James's Parish Board of Guardians, 7–8 September 1854 — pump handle removed.
export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const s = k.safe;
  const order = k.document({
    key: 's7-ord', kind: 'letter', x: w * 0.5, y: h * 0.52, w: s.w * 0.58, h: s.h * 0.72, rotate: -1,
    title: 'ST JAMES PARISH BOARD',
    text: ['7 Sep 1854: Evidence heard', '8 Sep 1854: Order carried out', 'Broad Street pump handle', 'unscrewed and removed'],
    typed: f.between(1.4, 6.2),
    size: h * 0.034,
    p: f.between(0.4, 1.4),
  });
  k.tape({ key: 's7-t1', x: order.x - order.w * 0.42, y: order.y - order.h * 0.46, rotate: -38, p: f.between(1.2, 1.8) });
  k.tape({ key: 's7-t2', x: order.x + order.w * 0.42, y: order.y - order.h * 0.46, rotate: 34, p: f.between(1.6, 2.2) });
  k.stamp({ key: 's7-st', x: order.x + order.w * 0.16, y: order.y + order.h * 0.28, text: 'HANDLE REMOVED', rotate: -8, size: h * 0.044, p: f.between(8.0, 9.4) });
  k.label({ key: 's7-lbl', x: w * 0.2, y: h * 0.85, text: '8 September 1854', rotate: -2, p: f.between(6.8, 8.0) });
}
