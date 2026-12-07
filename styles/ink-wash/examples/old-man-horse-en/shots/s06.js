// s06 verdict (l09–l10): side by side again, the same refrain with the stakes raised: the neighbours' "terrible
// luck" against the old man's question, with his son sitting beside him, the crutch across his knees.
import { sideBySide } from '/@scenedesk/techniques/side-by-side/index.js';
import { groundUnder, neighbours, oldMan, son } from './land.js';

export function draw(f) {
  const k = f.kit;
  sideBySide(k, f, {
    reveal: 'left-first',
    p: f.between('l09', 'l10+1.2'),
    left: {
      title: 'They said',
      draw: (f, b) => {
        groundUnder(f, { x: b.x + b.w * 0.45, y: b.y + b.h * 0.92, w: b.w * 0.85, key: 'ground-left' });
        neighbours(f, { x: b.x + b.w * 0.66, y: b.y + b.h * 0.92, h: b.h * 0.44, n: 3, facing: 1, pose: 'bow', key: 'nb' });
        k.text('verdict-left-2', 'Terrible luck', { x: b.x + b.w / 2, y: b.y + b.h * 0.24, size: 80, role: 'title', align: 'center', reveal: 'write', p: f.between('l09@long', 'l09.end+0.6') });
      },
    },
    right: {
      title: 'He said',
      draw: (f, b) => {
        groundUnder(f, { x: b.x + b.w * 0.46, y: b.y + b.h * 0.92, w: b.w * 0.75, key: 'ground-right' });
        son(f, { x: b.x + b.w * 0.3, y: b.y + b.h * 0.92, h: b.h * 0.42, pose: 'sit', facing: 1, staff: true });
        oldMan(f, { x: b.x + b.w * 0.62, y: b.y + b.h * 0.92, h: b.h * 0.46, facing: -1 });
        k.text('verdict-right-2', 'Good luck?', { x: b.x + b.w / 2, y: b.y + b.h * 0.24, size: 84, role: 'title', align: 'center', reveal: 'write', p: f.between('l10@good', 'l10.end') });
      },
    },
  });
}
