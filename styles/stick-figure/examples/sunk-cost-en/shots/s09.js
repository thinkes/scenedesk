// s09 the exit (l11): she stands up and walks out along a road toward a low sun; the door she leaves is behind her.
import { span } from './common.js';

export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const ground = h * 0.86;
  k.ground({ key: 'road', y: ground, w: w * 2.4, x: w * 0.9 });
  // the cinema door she came out of, small and behind
  k.stroke([[w * 0.1, ground], [w * 0.1, ground - h * 0.42], [w * 0.2, ground - h * 0.42], [w * 0.2, ground]], { key: 'door', width: 8, color: k.tokens.ink3 });
  // the evening sun, low on the road, in the accent
  const sunUp = span(f, 'l11@walks', 'l11@evening');
  k.mark('dot', { key: 'sun', x: w * 0.9, y: ground - h * 0.3, r: h * 0.16, p: sunUp, z: 2.4, tone: 0.9 });
  const walk = f.between('l11@stands', 'l11.end', 'linear');
  const x = w * (0.2 + 0.55 * walk);
  k.figure({ key: 'mia', x, y: ground, h: h * 0.4, pose: walk > 0.12 ? 'walk' : 'stand', facing: 1, mood: 'happy', t: f.lt });
}
