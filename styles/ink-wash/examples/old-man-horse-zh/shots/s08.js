// s08 count (z15): ten marks counted out on plain paper, nine of them toned seal red as "十个里死了九个" is said;
// the one left in ink is the one family that was spared.
import { countGrid } from '/@scenedesk/techniques/counting/index.js';

export function draw(f) {
  const k = f.kit;
  const s = k.safe;
  countGrid(k, f, {
    n: 10, cols: 5, highlight: 9, label: '十之九',
    box: { x: s.x + s.w * 0.22, y: s.y + s.h * 0.14, w: s.w * 0.56, h: s.h * 0.5 },
    p: f.between('z15', 'z15.end+0.3'),
  });
}
