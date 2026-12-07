import { countGrid } from '/@scenedesk/techniques/counting/index.js';

export function draw(f) {
  countGrid(f.kit, f, { n: 10, cols: 5, highlight: 9, label: '9 / 10', p: f.between('l02', 'l02.end') });
}
