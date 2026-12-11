// s08 the price (l10, from "fifteen dollars"): side by side. On the left, the fifteen dollars as a reason to stay (crossed); on the right,
// the same coin as the price of a lesson, with the bulb it bought.
import { sideBySide } from '/@scenedesk/techniques/side-by-side/index.js';
import { span } from './common.js';

export function draw(f) {
  const k = f.kit;
  sideBySide(k, f, {
    reveal: 'left-first',
    p: f.between('l10@fifteen', 'l10.end', 'linear'),
    divider: 'brush',
    left: {
      title: 'a reason to stay',
      draw: (f, b) => {
        k.icon('coin', { key: 'coin-l', x: b.x + b.w / 2, y: b.y + b.h * 0.42, size: b.h * 0.42, p: b.p, color: k.tokens.ink3 });
        k.mark('cross', { key: 'x-l', x: b.x + b.w / 2, y: b.y + b.h * 0.42, size: b.h * 0.2, p: span(f, 'l10@reason', 'l10@stay'), width: 13 });
      },
    },
    right: {
      title: 'the price of a lesson',
      draw: (f, b) => {
        k.icon('coin', { key: 'coin-r', x: b.x + b.w * 0.3, y: b.y + b.h * 0.42, size: b.h * 0.34, p: b.p, color: k.tokens.ink3 });
        k.mark('arrow', { key: 'buys', x: b.x + b.w * 0.45, y: b.y + b.h * 0.42, x2: b.x + b.w * 0.58, y2: b.y + b.h * 0.42, p: span(f, 'l10@price', 'l10@lesson'), width: 9 });
        k.icon('bulb', { key: 'bulb', x: b.x + b.w * 0.76, y: b.y + b.h * 0.4, size: b.h * 0.42, p: span(f, 'l10@lesson', 'l10.end'), color: k.tokens.ink });
      },
    },
  });
}
