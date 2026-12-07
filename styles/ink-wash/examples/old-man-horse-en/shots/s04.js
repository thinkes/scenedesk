// s04 yard (l05–l06): the neighbours crowd round the fine horse, bowing and pointing; the old man stands apart on
// the right. At l06 the camera finds him as he answers.
import { neighbours, oldMan } from './land.js';

export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  k.mountains({ key: 'yard-far', x: w * 0.5, y: h * 0.62, w: w * 2.2, h: h * 0.3, z: 3.2, tone: 0.45, peaks: 5, color: k.tokens.indigo });
  k.grass({ key: 'yard-grass', x: w * 0.5, y: h * 0.99, w: w * 1.4, h: h * 0.05, n: 60, t: f.lt, sway: 0.5, z: 0.95 });
  k.horse({ key: 'wild', x: w * 0.5, y: h * 0.9, h: h * 0.3, facing: 1, gait: 'stand', t: f.lt, z: 1, tone: 0.95 });
  neighbours(f, { x: w * 0.26, y: h * 0.93, h: h * 0.4, n: 3, facing: 1, pose: (i) => (i === 1 ? 'point' : i === 0 ? 'bow' : 'stand'), key: 'nb' });
  oldMan(f, { x: w * 0.8, y: h * 0.93, h: h * 0.44, facing: -1 });
}
