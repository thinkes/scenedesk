export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  k.document({ key: 'map', kind: 'map', x: w * 0.2, y: h * 0.3, w: w * 0.3, h: h * 0.45, rotate: 2, p: f.between(0, 0.8) });
  k.document({ key: 'ledger', kind: 'ledger', x: w * 0.5, y: h * 0.32, w: w * 0.24, h: h * 0.5, rotate: -2, p: f.between(0.2, 1) });
  k.document({ key: 'clip', kind: 'clipping', x: w * 0.8, y: h * 0.3, w: w * 0.26, h: h * 0.45, rotate: 5, p: f.between(0.4, 1.2) });
  k.document({ key: 'wire', kind: 'telegram', x: w * 0.2, y: h * 0.78, w: w * 0.3, h: h * 0.3, rotate: -4, text: ['ARRIVED SAFE STOP'], p: f.between(0.6, 1.4) });
  k.slide({ key: 'sl1', x: w * 0.48, y: h * 0.78, size: h * 0.24, label: '1958', rotate: 3, p: f.between(0.8, 1.5) });
  k.slide({ key: 'sl2', x: w * 0.62, y: h * 0.8, size: h * 0.24, rotate: -5, p: f.between(0.9, 1.6) });
  k.strip({ key: 'neg', x: w * 0.82, y: h * 0.78, w: w * 0.3, frames: 4, rotate: -8, p: f.between(1, 1.8) });
  k.mark('underline', { key: 'u', x: w * 0.4, y: h * 0.62, x2: w * 0.58, p: f.between(1.5, 2) });
  k.mark('arrow', { key: 'a', x: w * 0.6, y: h * 0.62, x2: w * 0.72, y2: h * 0.5, p: f.between(1.5, 2) });
  k.mark('cross', { key: 'x', x: w * 0.9, y: h * 0.6, size: 10, p: f.between(1.5, 2) });
  k.mark('seal', { key: 'seal', x: w * 0.92, y: h * 0.12, size: 22, text: 'ARCHIVE', p: f.between(1.6, 2.4) });
}
