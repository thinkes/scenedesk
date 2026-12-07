// s02 the pull (l02–l03): medium. She thinks; a thought bubble holds what she is telling herself, and the coin she
// paid is crossed out at "away".
import { chair, label, span } from './common.js';

export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const ground = h * 0.9;
  k.ground({ key: 'floor', y: ground, w: w * 1.5 });
  const x = w * 0.36;
  chair(k, { x, y: ground, h: h * 0.78, facing: 1 });
  k.figure({ key: 'mia', x, y: ground, h: h * 0.78, pose: 'sit', facing: 1, mood: 'worried', t: f.lt });
  // what she tells herself
  const say = span(f, 'l02@most', 'l03@because');
  if (say > 0) k.bubble({ key: 'thought', kind: 'thought', x: w * 0.7, y: h * 0.26, w: w * 0.3, text: 'But I paid for it.', tail: { x: w * 0.5, y: h * 0.4 }, p: say, size: 56 });
  // leaving "throws away" the money: the coin, then a cross over it
  const coin = span(f, 'l03@leaving', 'l03@feels');
  k.icon('coin', { key: 'coin', x: w * 0.74, y: h * 0.62, size: h * 0.2, p: coin, color: k.tokens.accent });
  k.mark('cross', { key: 'gone', x: w * 0.74, y: h * 0.62, size: h * 0.12, p: span(f, 'l03@away', 'l03@away.end+0.2'), width: 12 });
  label(f, 'cost', 'fifteen dollars', { x: w * 0.74, y: h * 0.8, size: 44, from: 'l03@throwing', to: 'l03@away', color: k.tokens.ink3 });
}
