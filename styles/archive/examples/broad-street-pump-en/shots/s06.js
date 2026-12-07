// Shot 6 (l07): Anomaly 2 — Susannah Eley in Hampstead, miles away, linked to Broad Street by a red thread.
export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const s = k.safe;
  const map = k.document({ key: 's6-map', kind: 'map', x: w * 0.28, y: h * 0.52, w: s.w * 0.36, h: s.h * 0.58, rotate: -2, title: 'BROAD ST. PUMP', p: f.between(0.2, 1.0) });
  const rec = k.document({
    key: 's6-rec', kind: 'letter', x: w * 0.72, y: h * 0.5, w: s.w * 0.38, h: s.h * 0.62, rotate: 2,
    title: 'HAMPSTEAD · 2 SEP 1854',
    text: ['Susannah Eley (widow)', 'Miles from Soho', 'Daily water cart from', 'Broad Street pump'],
    typed: f.between(1.6, 5.4),
    size: h * 0.03,
    p: f.between(0.9, 1.8),
  });
  const p1 = k.pin({ key: 's6-p1', x: map.x + map.w * 0.14, y: map.y - map.h * 0.04, p: f.between(2.2, 2.9) });
  const p2 = k.pin({ key: 's6-p2', x: rec.x - rec.w * 0.42, y: rec.y - rec.h * 0.42, p: f.between(2.7, 3.4) });
  k.thread({ key: 's6-th', from: p1, to: p2, sag: 0.14, p: f.between(3.4, 4.6) });
  k.tag({ key: 's6-tag', x: w * 0.5, y: h * 0.86, text: 'Snow, 1855, p. 44', rotate: -1, tie: { x: rec.x - rec.w * 0.1, y: rec.y + rec.h * 0.45 }, p: f.between(5.4, 6.6) });
}
