// Shot 8 (l10): full light table overview — map, death register and case card linked by red thread.
export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const s = k.safe;
  const led = k.document({ key: 's8-led', kind: 'ledger', x: w * 0.24, y: h * 0.56, w: s.w * 0.26, h: s.h * 0.58, rotate: -4, title: 'REGISTER', size: h * 0.028, p: f.between(0.2, 1.0) });
  const map = k.document({ key: 's8-map', kind: 'map', x: w * 0.52, y: h * 0.5, w: s.w * 0.36, h: s.h * 0.62, rotate: 1, title: 'SOHO · 1854', size: h * 0.03, p: f.between(0.5, 1.3) });
  const card = k.document({ key: 's8-card', kind: 'card', x: w * 0.78, y: h * 0.58, w: s.w * 0.24, h: s.h * 0.46, rotate: 4, title: 'RECORDS', size: h * 0.028, p: f.between(0.8, 1.6) });
  const p1 = k.pin({ key: 's8-p1', x: led.x + led.w * 0.36, y: led.y - led.h * 0.42, p: f.between(1.4, 2.0) });
  const p2 = k.pin({ key: 's8-p2', x: map.x, y: map.y, p: f.between(1.8, 2.4) });
  const p3 = k.pin({ key: 's8-p3', x: card.x - card.w * 0.2, y: card.y - card.h * 0.32, p: f.between(2.2, 2.8) });
  k.thread({ key: 's8-t1', from: p1, to: p2, sag: 0.1, p: f.between(2.4, 3.4) });
  k.thread({ key: 's8-t2', from: p2, to: p3, sag: 0.1, p: f.between(2.8, 3.8) });
  k.label({ key: 's8-lbl', x: w * 0.52, y: h * 0.87, text: 'John Snow · 1855', rotate: 0, p: f.between(3.4, 4.6) });
  k.mark('seal', { key: 's8-seal', x: w * 0.84, y: h * 0.2, size: h * 0.08, text: 'PROVEN', p: f.between(4.4, 5.6) });
}
