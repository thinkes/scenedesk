// s01 the cinema (l01): wide, one person in a seat in front of a screen. She is drawn on as the line starts; the
// coin and its "$15" arrive with "fifteen dollars"; her face turns worried at "bad".
import { chair, label, span } from './common.js';

export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const ground = h * 0.86;
  k.ground({ key: 'floor', y: ground, w: w * 1.5, p: span(f, 'film.start+0.3', 'l01@paid') });
  // the screen: a frame, and on it a flat, unhappy picture
  const sx = w * 0.62;
  const sy = h * 0.16;
  const sw = w * 0.3;
  const sh = h * 0.4;
  k.stroke([[sx, sy], [sx + sw, sy], [sx + sw, sy + sh], [sx, sy + sh], [sx, sy]], { key: 'screen', width: 9, progress: span(f, 'film.start+0.3', 'l01@paid'), color: k.tokens.ink2 });
  k.stroke([[sx + sw * 0.5, sy + sh], [sx + sw * 0.5, ground]], { key: 'screen-post', width: 6, color: k.tokens.ink4, progress: span(f, 'l01@paid', 'l01@movie') });
  const bad = f.between('l01@minutes', 'l01@bad', 'linear');
  if (bad > 0) {
    // the film on the screen: a flat line that was a smile
    const cx = sx + sw / 2;
    const cy = sy + sh / 2;
    k.stroke([[cx - sw * 0.16, cy + sh * 0.12], [cx, cy + sh * 0.05], [cx + sw * 0.16, cy + sh * 0.12]], { key: 'film-mouth', width: 7, color: k.tokens.ink3, progress: bad });
    for (const side of [-1, 1]) k.mark('dot', { key: `film-eye${side}`, x: cx + side * sw * 0.13, y: cy - sh * 0.1, r: 8, color: k.tokens.ink3, p: bad });
  }
  const x = w * 0.34;
  chair(k, { x, y: ground, h: h * 0.5, facing: 1 });
  k.figure({ key: 'mia', x, y: ground, h: h * 0.5, pose: 'sit', facing: 1, mood: f.between('l01@bad', 'l01@bad.end', 'linear') > 0 ? 'worried' : 'neutral', p: span(f, 'film.start+0.3', 'l01@paid') });
  // the ticket's price
  const coin = span(f, 'l01@fifteen', 'l01@dollars.end');
  k.icon('coin', { key: 'coin', x: w * 0.14, y: h * 0.32, size: h * 0.2, p: coin, color: k.tokens.accent });
  label(f, 'price', '$15', { x: w * 0.14, y: h * 0.52, size: 76, from: 'l01@dollars', to: 'l01@dollars.end+0.3', role: 'title', color: k.tokens.accent, weight: 700 });
}
