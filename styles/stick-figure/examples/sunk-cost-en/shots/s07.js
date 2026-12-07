// s07 the question (l08–l09): the way out is a different question. Two labels, what the old question asks (crossed
// out) and what the new one asks (underlined); she stands between them with a question mark.
import { label, span } from './common.js';

export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const ground = h * 0.9;
  k.ground({ key: 'floor', y: ground, w: w * 1.5 });
  k.figure({ key: 'mia', x: w * 0.5, y: ground, h: h * 0.68, pose: 'think', facing: 1, mood: 'neutral', t: f.lt });
  k.icon('question', { key: 'q', x: w * 0.52, y: h * 0.14, size: h * 0.1, p: span(f, 'l08@different', 'l08@question'), color: k.tokens.accent });
  // the old question
  label(f, 'old', 'already put in', { x: w * 0.17, y: h * 0.4, size: 62, from: 'l09@what', to: 'l09@in', color: k.tokens.ink3 });
  k.mark('cross', { key: 'old-x', x: w * 0.17, y: h * 0.4, size: h * 0.07, p: span(f, 'l09@in', 'l09@but'), width: 11, color: k.tokens.ink3 });
  // the new one
  label(f, 'new', 'starting today', { x: w * 0.83, y: h * 0.4, size: 74, from: 'l09@starting', to: 'l09@today', role: 'title', weight: 700 });
  k.mark('underline', { key: 'new-u', x: w * 0.7, y: h * 0.47, x2: w * 0.96, y2: h * 0.47, p: span(f, 'l09@today', 'l09@choose'), width: 11 });
}
