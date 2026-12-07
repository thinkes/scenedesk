// s06 verdict (z11–z12): side by side again, the refrain with the stakes raised: the neighbours now say 大祸,
// against the old man's same four characters, his son sitting beside him with the crutch across his knees.
import { sideBySide } from '/@scenedesk/techniques/side-by-side/index.js';
import { groundUnder, neighbours, oldMan, son } from './land.js';

export function draw(f) {
  const k = f.kit;
  sideBySide(k, f, {
    reveal: 'left-first',
    p: f.between('z11', 'z12+1.2'),
    left: {
      title: '邻人说',
      draw: (f, b) => {
        groundUnder(f, { x: b.x + b.w * 0.45, y: b.y + b.h * 0.92, w: b.w * 0.85, key: 'ground-left' });
        neighbours(f, { x: b.x + b.w * 0.66, y: b.y + b.h * 0.92, h: b.h * 0.44, n: 3, facing: 1, pose: 'bow', key: 'nb' });
        k.text('verdict-left-2', '大祸', { x: b.x + b.w / 2, y: b.y + b.h * 0.24, size: 104, role: 'title', align: 'center', reveal: 'write', p: f.between('z11@安慰', 'z11.end+0.6') });
      },
    },
    right: {
      title: '老翁说',
      draw: (f, b) => {
        groundUnder(f, { x: b.x + b.w * 0.46, y: b.y + b.h * 0.92, w: b.w * 0.75, key: 'ground-right' });
        son(f, { x: b.x + b.w * 0.3, y: b.y + b.h * 0.92, h: b.h * 0.42, pose: 'sit', facing: 1, staff: true });
        oldMan(f, { x: b.x + b.w * 0.62, y: b.y + b.h * 0.92, h: b.h * 0.46, facing: -1 });
        k.text('verdict-right-2', '焉知非福', { x: b.x + b.w / 2, y: b.y + b.h * 0.24, size: 104, role: 'title', align: 'center', reveal: 'write', p: f.between('z12@这怎么', 'z12@福.end+0.3') });
      },
    },
  });
}
