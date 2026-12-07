// Shot 2: side-by-side comparison — Miasma (Bad Air) vs Waterborne (John Snow) on two index cards.
import { sideBySide } from '/@scenedesk/techniques/side-by-side/index.js';

export function draw(f) {
  const k = f.kit;
  const { h } = k.size;
  sideBySide(k, f, {
    reveal: 'left-first',
    p: f.between(0.25, 4.6),
    left: {
      title: 'Miasma (Bad Air)',
      draw(ff, b) {
        k.document({
          key: 's2-l', kind: 'card', x: b.x + b.w * 0.5, y: b.y + b.h * 0.46, w: b.w * 0.84, h: b.h * 0.62, rotate: -1.5,
          title: 'ORTHODOX VIEW',
          text: ['Blamed night air', 'No clear map pattern'],
          size: h * 0.032,
          p: b.p,
        });
      },
    },
    right: {
      title: 'Waterborne',
      draw(ff, b) {
        const card = k.document({
          key: 's2-r', kind: 'card', x: b.x + b.w * 0.5, y: b.y + b.h * 0.46, w: b.w * 0.84, h: b.h * 0.62, rotate: 1.5,
          title: 'JOHN SNOW, M.D.',
          text: ['Suspected drinking water', 'Traced every fatal home'],
          size: h * 0.032,
          p: b.p,
        });
        k.pin({ key: 's2-pin', x: card.x + card.w * 0.4, y: card.y - card.h * 0.42, p: b.p });
      },
    },
  });
}
