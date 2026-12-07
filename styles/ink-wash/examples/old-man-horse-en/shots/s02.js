// s02 verdict (l02–l03): side by side, the neighbours' verdict against the old man's question. The left side
// comes with l02, the right with l03; each verdict is written as it is spoken.
import { sideBySide } from '/@scenedesk/techniques/side-by-side/index.js';
import { groundUnder, neighbours, oldMan } from './land.js';

export function draw(f) {
  const k = f.kit;
  sideBySide(k, f, {
    reveal: 'left-first',
    p: f.between('l02', 'l03+0.9'),
    left: {
      title: 'They said',
      draw: (f, b) => {
        groundUnder(f, { x: b.x + b.w * 0.42, y: b.y + b.h * 0.92, w: b.w * 0.8, key: 'ground-left' });
        neighbours(f, { x: b.x + b.w * 0.62, y: b.y + b.h * 0.92, h: b.h * 0.44, n: 3, facing: 1, pose: (i) => (i === 0 ? 'bow' : 'stand'), key: 'nb' });
        k.text('verdict-left', 'Bad luck', { x: b.x + b.w / 2, y: b.y + b.h * 0.24, size: 84, role: 'title', align: 'center', reveal: 'write', p: f.between('l02@comfort', 'l02.end+0.5') });
      },
    },
    right: {
      title: 'He said',
      draw: (f, b) => {
        groundUnder(f, { x: b.x + b.w * 0.45, y: b.y + b.h * 0.92, w: b.w * 0.5, key: 'ground-right' });
        oldMan(f, { x: b.x + b.w * 0.45, y: b.y + b.h * 0.92, h: b.h * 0.46, facing: -1 });
        k.text('verdict-right', 'Good luck?', { x: b.x + b.w / 2, y: b.y + b.h * 0.24, size: 84, role: 'title', align: 'center', reveal: 'write', p: f.between('l03@good', 'l03.end') });
      },
    },
  });
}
