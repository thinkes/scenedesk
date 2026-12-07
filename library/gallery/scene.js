// The gallery's test art, drawn in code: a few small scenes with near and far layers, so that a camera move, a
// light, the air or a transition has something to act on. A preview's shot picks what it shows with the query
// string of its module (each string is its own module, so its own scene):
//   ?scene=scroll | a | b      the long view by the river; a boat under the mountains; a hut under a pine
//   &size=wide | medium | close   how near the subject is (recipes)
//   &marks=circle,arrow,label  marks on the subject; &mark=seal a seal on the answer
//   &title=<text>              a title written in; &technique=counting | side-by-side (&n, &highlight)
//   &side=left | right         which side the subject stands on (cross-cutting)
//   &from=<s>&to=<s>           the shot's time in the film, for what is written or marked during it
import { countGrid } from '/@scenedesk/techniques/counting/index.js';
import { sideBySide } from '/@scenedesk/techniques/side-by-side/index.js';

const q = new URL(import.meta.url).searchParams;
const scene = q.get('scene') ?? 'scroll';
const size = q.get('size') ?? 'wide';
const marks = (q.get('marks') ?? '').split(',').filter(Boolean);
const from = Number(q.get('from') ?? 0);
const to = Number(q.get('to') ?? from + 5);
const SCALE = { wide: 1, medium: 1.9, close: 3.2 };

/** Where the subject stands, as a share of the frame. */
export const SUBJECT = { x: 0.62, y: 0.88 };

export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const side = q.get('side');
  const subject = { x: w * (side === 'left' ? 0.32 : side === 'right' ? 0.68 : SUBJECT.x), y: h * SUBJECT.y };
  const technique = q.get('technique');
  if (technique === 'counting') return countGrid(k, f, countBox(k, f));
  if (technique === 'side-by-side') return compare(k, f);
  if (scene === 'a') river(f, k);
  else if (scene === 'b') hut(f, k);
  else scroll(f, k, subject, SCALE[size] ?? 1);
  annotate(f, k, subject, SCALE[size] ?? 1);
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

// What a recipe asks to be written or marked during the shot.
function annotate(f, k, subject, s) {
  const { w, h } = k.size;
  const fh = h * 0.22 * s;
  const head = { x: subject.x, y: subject.y - fh * 0.6 };
  // in film time, so marks go on being drawn while a recipe holds the picture still (f.between follows the shot's
  // clock, which a freeze stops)
  const at = (a, b) => {
    const t0 = from + a * (to - from);
    const t1 = from + b * (to - from);
    return Math.min(1, Math.max(0, (f.t - t0) / (t1 - t0)));
  };
  if (marks.includes('circle')) k.mark('circle', { key: 'circle', x: head.x, y: head.y, r: fh * 0.62, p: at(0.15, 0.4), color: k.tokens.accent });
  if (marks.includes('arrow')) k.mark('arrow', { key: 'arrow', x: head.x - fh * 1.9, y: head.y - fh * 0.9, x2: head.x - fh * 0.75, y2: head.y - fh * 0.2, p: at(0.35, 0.55) });
  if (marks.includes('label')) k.text('label', 'the detail', { x: head.x - fh * 2.3, y: head.y - fh * 1.15, size: Math.round(h * 0.06), role: 'label', align: 'center', reveal: 'write', p: at(0.5, 0.75) });
  const title = q.get('title');
  if (title) k.text('title', title, { x: w / 2, y: h * 0.28, size: Math.round(h * 0.11), role: 'title', align: 'center', reveal: 'write', p: at(0.1, 0.5) });
  if (q.get('mark') === 'seal') k.mark('seal', { key: 'seal', x: w * 0.82, y: h * 0.26, size: Math.round(h * 0.12), text: '印', p: at(0.3, 0.6) });
}

function countBox(k, f) {
  const s = k.safe;
  const n = Number(q.get('n') ?? 10);
  return { n, cols: Math.min(5, n), highlight: Number(q.get('highlight') ?? Math.ceil(n / 2)), label: `${q.get('highlight') ?? Math.ceil(n / 2)} in ${n}`, box: { x: s.x + s.w * 0.25, y: s.y + s.h * 0.12, w: s.w * 0.5, h: s.h * 0.5 }, p: f.between(from, from + (to - from) * 0.8) };
}

function compare(k, f) {
  const side = (title, pose) => ({
    title,
    draw: (f, b) => k.figure({ key: `cmp-${title}`, x: b.x + b.w / 2, y: b.y + b.h * 0.9, h: b.h * 0.5, pose, t: f.lt, staff: true, beard: true }),
  });
  sideBySide(k, f, { left: side('before', 'stand'), right: side('after', 'bow'), reveal: 'left-first', p: f.between(from, from + (to - from) * 0.8) });
}
