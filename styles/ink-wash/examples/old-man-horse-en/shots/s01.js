// s01 frontier (l01): the whole place, then the hut. The horse grazes by the paddock; at "lost" it bolts,
// growing small and pale as it crosses toward the wall and the border, while the old man points after it. It is
// gone just before the cut to the verdicts.
import { ease, frontier, home, oldMan } from './land.js';

export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  frontier(f);
  home(f);
  const go = ease(f.between('l01@lost', 'l03-0.15'));
  const gone = f.between('l01@horse', 'l03-0.1');
  k.horse({
    key: 'horse', x: w * (0.46 + 0.42 * go), y: h * (0.875 - 0.2 * go), h: h * (0.15 - 0.1 * go), facing: 1,
    gait: go > 0 ? 'gallop' : 'stand', t: f.lt, z: 1, tone: 0.9 - 0.45 * go, alpha: 1 - gone,
  });
  oldMan(f, { x: w * 0.3, y: h * 0.885, h: h * 0.21, facing: 1, pose: go > 0.15 ? 'point' : 'stand' });
}
