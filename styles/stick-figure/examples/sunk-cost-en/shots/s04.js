// s04 the name (l05): the idea gets its name, written big, and underlined where it matters. A small figure points
// at it, so the name is something someone is showing.
import { label, span } from './common.js';

export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const ground = h * 0.9;
  k.ground({ key: 'floor', y: ground, w: w * 1.5 });
  label(f, 'name', 'sunk cost', { x: w * 0.56, y: h * 0.4, size: 190, from: 'l05@sunk', to: 'l05@fallacy', role: 'title', weight: 700 });
  k.mark('underline', { key: 'under', x: w * 0.3, y: h * 0.56, x2: w * 0.82, y2: h * 0.56, p: span(f, 'l05@fallacy', 'l05@we'), width: 14 });
  label(f, 'sub', 'a fallacy', { x: w * 0.56, y: h * 0.69, size: 60, from: 'l05@fallacy', to: 'l05@we', color: k.tokens.ink3 });
  k.figure({ key: 'mia', x: w * 0.14, y: ground, h: h * 0.52, pose: 'point', facing: 1, mood: 'happy', t: f.lt, p: span(f, 'l05', 'l05@sunk') });
}
