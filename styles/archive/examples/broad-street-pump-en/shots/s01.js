// Shot 1 (hook): September 1854 death register and newspaper clipping on the light table.
export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const s = k.safe;
  const led = k.document({
    key: 's1-led', kind: 'ledger', x: w * 0.38, y: h * 0.54, w: s.w * 0.42, h: s.h * 0.72, rotate: -2,
    title: 'DEATH REGISTER · 1854',
    size: h * 0.032,
    text: ['SOHO, ST JAMES', '10 DAYS: 500+ FATAL', 'BROAD STREET AREA'],
    typed: f.between(1.4, 3.8),
    p: f.between(0.35, 1.3),
  });
  k.document({ key: 's1-clip', kind: 'clipping', x: w * 0.73, y: h * 0.46, w: s.w * 0.28, h: s.h * 0.56, rotate: 3, p: f.between(1.6, 2.6) });
  k.mark('underline', { key: 's1-ul', x: led.x - led.w * 0.36, y: led.y - led.h * 0.11, x2: led.x + led.w * 0.32, y2: led.y - led.h * 0.13, p: f.between(3.2, 4.2) });
  k.tag({ key: 's1-tag', x: w * 0.76, y: h * 0.82, text: 'GRO Return, Sep 1854', rotate: -3, tie: { x: led.x + led.w * 0.44, y: led.y + led.h * 0.2 }, p: f.between(3.8, 5.0) });
}
