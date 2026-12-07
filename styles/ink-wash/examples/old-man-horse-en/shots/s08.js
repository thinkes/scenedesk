// s08 count (l13): ten marks counted out on plain paper, nine of them toned seal red as "nine out of ten died" is
// said; the one left in ink is the one who came home.
import { countGrid } from '/@scenedesk/techniques/counting/index.js';

export function draw(f) {
  const k = f.kit;
  const s = k.safe;
  countGrid(k, f, {
    n: 10, cols: 5, highlight: 9, label: '9 in 10',
    box: { x: s.x + s.w * 0.22, y: s.y + s.h * 0.14, w: s.w * 0.56, h: s.h * 0.5 },
    p: f.between('l13', 'l13.end+0.3'),
  });
}
