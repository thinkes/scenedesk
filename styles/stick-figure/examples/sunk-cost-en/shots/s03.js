// s03 the bill (l04): the money is gone either way (a crossed coin, pale); staying adds two clocks, one for each
// hour, in the accent.
import { label, span } from './common.js';

export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const y = h * 0.46;
  k.icon('coin', { key: 'coin', x: w * 0.24, y, size: h * 0.3, p: span(f, 'l04', 'l04@gone'), color: k.tokens.ink3 });
  k.mark('cross', { key: 'gone', x: w * 0.24, y, size: h * 0.17, p: span(f, 'l04@gone', 'l04@either'), width: 12, color: k.tokens.ink3 });
  label(f, 'gone', 'gone either way', { x: w * 0.24, y: h * 0.7, size: 46, from: 'l04@gone', to: 'l04@way', color: k.tokens.ink3 });
  k.mark('arrow', { key: 'then', x: w * 0.4, y, x2: w * 0.54, y2: y, p: span(f, 'l04@staying', 'l04@adds'), width: 9 });
  k.icon('clock', { key: 'clock1', x: w * 0.64, y, size: h * 0.26, p: span(f, 'l04@two', 'l04@more'), color: k.tokens.accent });
  k.icon('clock', { key: 'clock2', x: w * 0.82, y, size: h * 0.26, p: span(f, 'l04@more', 'l04@hours'), color: k.tokens.accent });
  label(f, 'hours', '+ 2 hours', { x: w * 0.73, y: h * 0.7, size: 72, from: 'l04@hours', to: 'l04@bill', role: 'title', color: k.tokens.accent, weight: 700 });
}
