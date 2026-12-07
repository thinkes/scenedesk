// s05 ride (l07–l08), seen from low: the son gallops the fine horse across the summer steppe. At "threw" the
// horse stops short and he is thrown; the picture freezes as he lands, and a circle marks the broken leg.
import { ease, filmSpan, son } from './land.js';

export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  k.mountains({ key: 'steppe-far', x: w * 0.6, y: h * 0.74, w: w * 2.4, h: h * 0.22, z: 3.2, tone: 0.45, peaks: 6, color: k.tokens.indigo });
  k.mountains({ key: 'steppe-ridge', x: w * 0.2, y: h * 0.82, w: w * 1.6, h: h * 0.12, z: 2, tone: 0.55, peaks: 3 });
  k.clouds({ key: 'summer', x: w * 0.6, y: h * 0.2, w: w * 0.8, h: h * 0.12, t: f.lt, drift: 6, z: 3, alpha: 0.4 });
  k.grass({ key: 'steppe-grass', x: w * 0.5, y: h * 0.99, w: w * 2.2, h: h * 0.07, n: 110, t: f.lt, sway: 0.8, z: 0.95 });

  const ride = f.between('l07', 'l08@threw');
  const thrown = ease(f.between('l08@threw', 'l08@threw+0.55'));
  const hx = w * (0.12 + 0.6 * ride);
  const hy = h * 0.92;
  const hh = h * 0.22;
  k.horse({ key: 'wild', x: hx, y: hy, h: hh, facing: 1, gait: thrown > 0 ? 'stand' : 'gallop', t: f.lt, z: 1, tone: 0.95 });
  if (thrown <= 0) {
    son(f, { x: hx - hh * 0.05, y: hy - hh * 0.86, h: hh * 0.95, pose: 'sit', facing: 1 });
  } else {
    // thrown forward over the horse's head, landing on the ground in front of it
    const lx = hx + hh * (0.15 + 0.9 * thrown);
    const ly = hy - hh * 0.86 * (1 - thrown) - Math.sin(Math.PI * thrown) * hh * 0.35;
    son(f, { x: lx, y: ly, h: hh * 0.95, pose: 'sit', facing: thrown < 1 ? 1 : -1 });
    const mark = filmSpan(f, 'l08@broke+0.3', 'l08@broke+1.2');
    if (mark > 0) k.mark('circle', { x: lx + hh * 0.12, y: hy - hh * 0.12, r: hh * 0.38, p: mark, color: k.tokens.accent, key: 'leg' });
  }
}

export function cues() {
  return [
    { at: 'l07+0.2', type: 'gallop' },
    { at: 'l07+2.4', type: 'gallop' },
    { at: 'l08@threw+0.5', type: 'fall' },
  ];
}
