// Shot 2: side-by-side — Knowing the name (book & jargon) vs Knowing the thing (action & light bulb).
import { sideBySide } from '/@scenedesk/techniques/side-by-side/index.js';

export function draw(f) {
  const k = f.kit;
  const { h } = k.size;
  sideBySide(k, f, {
    reveal: 'left-first',
    p: f.between(0.25, 4.8),
    left: {
      title: 'Knowing the name',
      draw(ff, b) {
        k.box({ key: 's2-lb', kind: 'box', x: b.x + b.w * 0.12, y: b.y + b.h * 0.1, w: b.w * 0.76, h: b.h * 0.64, tint: 'shade', p: b.p });
        k.icon('book', { key: 's2-book', x: b.x + b.w * 0.5, y: b.y + b.h * 0.34, size: h * 0.15, p: b.p });
        k.text('s2-lt', 'Familiar words', { x: b.x + b.w * 0.5, y: b.y + b.h * 0.62, size: h * 0.044, role: 'label', align: 'center', reveal: 'write', p: b.p });
      },
    },
    right: {
      title: 'Knowing the thing',
      draw(ff, b) {
        k.box({ key: 's2-rb', kind: 'round', x: b.x + b.w * 0.12, y: b.y + b.h * 0.1, w: b.w * 0.76, h: b.h * 0.64, tint: 'highlight', p: b.p });
        k.icon('bulb', { key: 's2-bulb', x: b.x + b.w * 0.5, y: b.y + b.h * 0.34, size: h * 0.15, p: b.p });
        k.text('s2-rt', 'How it works', { x: b.x + b.w * 0.5, y: b.y + b.h * 0.62, size: h * 0.044, role: 'label', align: 'center', reveal: 'write', p: b.p });
      },
    },
  });
}
