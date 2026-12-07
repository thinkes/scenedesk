// The ink-wash gallery art (library/gallery/): a few small scenes with near and far layers, so that a camera move,
// a light, the air or a transition has something to act on: the long view by the river with an old man on the
// bank (scroll), a boat under the mountains (a), a hut under a pine (b). What a preview's query string asks for is
// in library/gallery/parts.js.
import { annotate, request, subjectAt, technique } from '/@scenedesk/library/gallery/parts.js';

const r = request(import.meta.url);

/** Where the subject stands, as a share of the frame. */
export const SUBJECT = { x: 0.62, y: 0.88 };

export function draw(f) {
  const k = f.kit;
  const { h } = k.size;
  const subject = subjectAt(k, r, SUBJECT);
  const figure = (ff, b, which) => k.figure({ key: `cmp-${which}`, x: b.x + b.w / 2, y: b.y + b.h * 0.9, h: b.h * 0.5, pose: which === 'after' ? 'bow' : 'stand', t: ff.lt, staff: true, beard: true });
  if (technique(f, k, r, figure)) return;
  if (r.scene === 'a') river(f, k);
  else if (r.scene === 'b') hut(f, k);
  else scroll(f, k, subject, r.scale);
  const fh = h * 0.22 * r.scale;
  annotate(f, k, r, { x: subject.x, y: subject.y - fh * 0.6 }, fh, { seal: '印' });
}

// The long view: far ranges, a ridge, the river with a boat, birds, a pine and rocks near, and the subject, an old
// man with a staff on the near bank. `s` scales everything about the subject, for medium and close shots.
function scroll(f, k, subject, s) {
  const { w, h } = k.size;
  const at = (x, y) => ({ x: subject.x + (w * x - subject.x) * s, y: subject.y + (h * y - subject.y) * s });
  // a pale wash over the sky: in ink painting snow, petals and the moon show only against a washed sky
  k.wash({ key: 'sky', x: -w * 0.2, y: -h * 0.2, w: w * 1.4, h: h * 0.85, color: k.tokens.ink3, alpha: 1, fade: 'down', soft: 30, z: 3.4 });
  const far = at(0.5, 0.58);
  k.mountains({ key: 'far', ...far, w: w * 2.2 * s, h: h * 0.36 * s, z: 3.2, tone: 0.5, peaks: 6, color: k.tokens.indigo });
  k.mountains({ key: 'ridge', ...at(0.72, 0.7), w: w * 1.4 * s, h: h * 0.22 * s, z: 2.2, tone: 0.62, peaks: 3, cun: 0.8 });
  k.water({ key: 'river', ...at(0.5, 0.78), w: w * 1.8 * s, h: h * 0.07 * s, t: f.lt, z: 1.6 });
  k.boat({ key: 'boat', ...at(0.3, 0.775), s: 0.55 * s, t: f.lt, z: 1.6, figure: true });
  k.birds({ key: 'birds', ...at(0.4, 0.24), n: 4, spread: w * 0.1 * s, t: f.lt, s: 0.6 * s, z: 2.6 });
  k.tree({ kind: 'pine', key: 'pine', ...at(0.12, 0.98), h: h * 0.55 * s, z: 1.05 });
  k.rocks({ key: 'rocks', ...at(0.86, 0.97), w: w * 0.12 * s, h: h * 0.1 * s, z: 1.05 });
  const ground = at(SUBJECT.x, SUBJECT.y);
  k.wash({ x: ground.x - w * 0.12 * s, y: ground.y - h * 0.02 * s, w: w * 0.24 * s, h: h * 0.05 * s, shape: 'ellipse', alpha: 0.16, soft: w * 0.02 * s, key: 'ground' });
  k.figure({ key: 'subject', x: subject.x, y: subject.y, h: h * 0.22 * s, facing: -1, pose: 'stand', t: f.lt, staff: true, beard: true });
  k.grass({ key: 'grass', ...at(0.5, 0.99), w: w * 1.4 * s, h: h * 0.05 * s, n: 50, t: f.lt, sway: 0.6, z: 0.95 });
}

// A boat on the river at the foot of the mountains: the place a transition leaves.
function river(f, k) {
  const { w, h } = k.size;
  k.mountains({ key: 'a-far', x: w * 0.6, y: h * 0.55, w: w * 2, h: h * 0.4, z: 3.2, tone: 0.5, peaks: 5, color: k.tokens.indigo });
  k.mountains({ key: 'a-peak', x: w * 0.25, y: h * 0.7, w: w * 0.8, h: h * 0.5, z: 1.8, tone: 0.75, peaks: 2, cun: 1 });
  k.water({ key: 'a-water', x: w * 0.5, y: h * 0.84, w: w * 1.6, h: h * 0.14, t: f.lt, z: 1.2 });
  k.boat({ key: 'a-boat', x: w * 0.6, y: h * 0.83, s: 0.9, t: f.lt, z: 1.1, figure: true });
  k.birds({ key: 'a-birds', x: w * 0.7, y: h * 0.2, n: 3, spread: w * 0.08, t: f.lt, s: 0.7, z: 2.4 });
}

// A hut under a pine, the wall far off: the place a transition arrives at.
function hut(f, k) {
  const { w, h } = k.size;
  k.mountains({ key: 'b-far', x: w * 0.5, y: h * 0.62, w: w * 2.2, h: h * 0.3, z: 3.2, tone: 0.45, peaks: 6, color: k.tokens.indigo });
  k.wall({ key: 'b-wall', x: w * 0.7, y: h * 0.66, w: w * 0.6, h: h * 0.16, towers: 2, z: 2.2, tone: 0.8 });
  k.tree({ kind: 'pine', key: 'b-pine', x: w * 0.2, y: h * 0.96, h: h * 0.6, z: 1.05 });
  k.house({ key: 'b-hut', kind: 'hut', x: w * 0.34, y: h * 0.9, h: h * 0.3, z: 1.1 });
  k.figure({ key: 'b-figure', x: w * 0.62, y: h * 0.9, h: h * 0.24, facing: -1, pose: 'walk', t: f.lt, staff: true });
  k.grass({ key: 'b-grass', x: w * 0.5, y: h * 0.99, w: w * 1.4, h: h * 0.05, n: 50, t: f.lt, sway: 0.6, z: 0.95 });
}
