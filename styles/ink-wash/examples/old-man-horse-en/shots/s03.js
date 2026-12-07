// s03 return (l04): months later, at dawn, the horse comes home across the steppe with a fine horse beside it;
// the camera keeps pace with them toward the hut, where the old man stands.
import { frontier, home, oldMan } from './land.js';

export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  frontier(f);
  home(f);
  k.birds({ key: 'geese', x: w * 0.62, y: h * 0.28, n: 5, spread: w * 0.12, t: f.lt, s: 0.8, z: 2.4 });
  const walk = f.between('l03.end+0.4', 'l05');
  const x = w * (1.1 - 0.42 * walk);
  // the fine horse of the steppe, larger and darker, a little ahead; the old horse beside and behind it
  k.horse({ key: 'wild', x, y: h * 0.885, h: h * 0.17, facing: -1, gait: 'walk', t: f.lt, z: 1, tone: 0.95 });
  k.horse({ key: 'horse', x: x + w * 0.17, y: h * 0.86, h: h * 0.145, facing: -1, gait: 'walk', t: f.lt + 0.4, z: 1.05, tone: 0.75 });
  oldMan(f, { x: w * 0.3, y: h * 0.885, h: h * 0.21, facing: 1, pose: f.between('l04@home', 'l04@home+0.3') > 0 ? 'point' : 'stand' });
}
