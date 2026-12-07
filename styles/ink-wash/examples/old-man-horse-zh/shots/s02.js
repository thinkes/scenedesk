// s02 verdict (z05–z06): side by side, the neighbours' verdict against the old man's question. The left side comes
// with z05, the right with z06. He says it in plain words ("这怎么就不是福呢"); the screen writes the four
// characters everyone knows.
import { sideBySide } from '/@scenedesk/techniques/side-by-side/index.js';
import { groundUnder, neighbours, oldMan } from './land.js';

export function draw(f) {
  const k = f.kit;
  sideBySide(k, f, {
    reveal: 'left-first',
    p: f.between('z05', 'z06+0.9'),
    left: {
      title: '邻人说',
      draw: (f, b) => {
        groundUnder(f, { x: b.x + b.w * 0.42, y: b.y + b.h * 0.92, w: b.w * 0.8, key: 'ground-left' });
        neighbours(f, { x: b.x + b.w * 0.62, y: b.y + b.h * 0.92, h: b.h * 0.44, n: 3, facing: 1, pose: (i) => (i === 0 ? 'bow' : 'stand'), key: 'nb' });
        k.text('verdict-left', '是祸', { x: b.x + b.w / 2, y: b.y + b.h * 0.24, size: 104, role: 'title', align: 'center', reveal: 'write', p: f.between('z05@安慰', 'z05.end+0.5') });
      },
    },
    right: {
      title: '老翁说',
      draw: (f, b) => {
        groundUnder(f, { x: b.x + b.w * 0.45, y: b.y + b.h * 0.92, w: b.w * 0.5, key: 'ground-right' });
        oldMan(f, { x: b.x + b.w * 0.45, y: b.y + b.h * 0.92, h: b.h * 0.46, facing: -1 });
        k.text('verdict-right', '焉知非福', { x: b.x + b.w / 2, y: b.y + b.h * 0.24, size: 104, role: 'title', align: 'center', reveal: 'write', p: f.between('z06@这怎么', 'z06@福.end+0.3') });
      },
    },
  });
}
