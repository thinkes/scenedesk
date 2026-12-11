// s07 war (l11–l12), seen from high on the ridge: beacon smoke rises from the wall's towers (drawn here, so it
// rises from the towers themselves), horsemen pour across the plain from the right, and the camera travels left
// to the young men walking out to meet them, bows in hand.
import { son } from './land.js';

export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  k.mountains({ key: 'war-far', x: w * 0.5, y: h * 0.42, w: w * 2.6, h: h * 0.26, z: 3.2, tone: 0.5, peaks: 7, color: k.tokens.indigo });
  k.wall({ key: 'war-wall', x: w * 0.62, y: h * 0.6, w: w * 1.3, h: h * 0.24, towers: 4, z: 2.2, tone: 0.9 });
  k.mountains({ key: 'war-ridge', x: w * 0.5, y: h * 0.7, w: w * 2.4, h: h * 0.1, z: 2, tone: 0.45, peaks: 4 });
  k.grass({ key: 'war-grass', x: w * 0.5, y: h * 0.99, w: w * 2.6, h: h * 0.06, n: 120, t: f.lt, sway: 1, z: 0.95 });

  // beacon smoke: a column of grey washes rising from two of the towers and leaning in the wind
  for (const [n, tx] of [[1, 0.47], [2, 0.79]]) {
    for (let j = 0; j < 7; j++) {
      const phase = (f.lt * 0.22 + j / 7) % 1;
      const r = h * (0.02 + 0.07 * phase);
      k.wash({ x: w * tx + phase * w * 0.05 - r, y: h * (0.43 - 0.36 * phase) - r, w: r * 2, h: r * 2.2, shape: 'ellipse', color: k.tokens.ink3, alpha: 0.9 * (1 - phase) * Math.min(1, phase * 6), soft: r * 0.5, z: 2.2, key: `beacon-${n}-${j}` });
    }
  }
  // the horsemen, small on the far plain, riding left in two ragged lines
  const pour = f.between('l11@horsemen', 'l12.end');
  for (let i = 0; i < 7; i++) {
    const x = w * (0.96 + (i % 4) * 0.11 + Math.floor(i / 4) * 0.055 - 0.62 * pour);
    const y = h * (0.73 + Math.floor(i / 4) * 0.045 + (i % 2) * 0.01);
    const hh = h * 0.085;
    k.horse({ key: `rider-horse-${i}`, x, y, h: hh, facing: -1, gait: 'gallop', t: f.lt + i * 0.21, z: 1.6, tone: 0.92 });
    k.figure({ key: `rider-${i}`, x: x - hh * 0.9, y: y - hh * 0.86, h: hh * 0.95, pose: 'sit', facing: -1, t: f.lt, hat: true, tone: 0.92 });
  }
  // the young men, walking out with their bows
  const out = f.between('l12', 'l13');
  for (let i = 0; i < 7; i++) {
    son(f, { key: `soldier-${i}`, x: w * (-0.06 + i * 0.055 + 0.18 * out), y: h * (0.9 + (i % 2) * 0.025), h: h * 0.2, facing: 1, pose: 'walk', staff: true, tone: 0.92 });
  }
}

export function cues() {
  return [
    // the drums come in with the brush-sweep: war arrives with the cut, one hit, not a sweep and then a drum
    { at: 0, type: 'war-drums' },
    { at: 'l11@horsemen', type: 'gallop' },
  ];
}
