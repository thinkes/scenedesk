// s10 the road (l12): the same road, pulled back; she is small and still walking toward the sun, and the last line is
// written on the empty paper above her.
import { label, span } from './common.js';

export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const ground = h * 0.86;
  k.ground({ key: 'road', y: ground, w: w * 2.4, x: w * 0.9 });
  k.mark('dot', { key: 'sun', x: w * 0.9, y: ground - h * 0.3, r: h * 0.16, z: 2.4, tone: 0.9 });
  const walk = f.between('l12', 'film.end', 'linear');
  k.figure({ key: 'mia', x: w * (0.62 + 0.16 * walk), y: ground, h: h * 0.26, pose: 'walk', facing: 1, mood: 'happy', t: f.lt });
  label(f, 'gone', 'What you spent is gone.', { x: w * 0.4, y: h * 0.28, size: 78, from: 'l12', to: 'l12@gone.end', role: 'title', color: k.tokens.ink3 });
  label(f, 'yours', 'What you do next is still yours.', { x: w * 0.4, y: h * 0.42, size: 78, from: 'l12@what#2', to: 'l12.end', role: 'title', weight: 700 });
}
