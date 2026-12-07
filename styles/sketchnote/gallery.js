// The sketchnote gallery art (library/gallery/): a page of notes with near and far parts, so that a camera move, a
// light, the air or a transition has something to act on: a banner, two boxes and an arrow, a list and a person
// (scroll), a box with an idea (a), a cloud with a goal (b). What a preview's query string asks for is in
// library/gallery/parts.js.
import { annotate, request, subjectAt, technique } from '/@scenedesk/library/gallery/parts.js';

const r = request(import.meta.url);

/** Where the subject stands, as a share of the frame. */
export const SUBJECT = { x: 0.66, y: 0.9 };

export function draw(f) {
  const k = f.kit;
  const { h } = k.size;
  const subject = subjectAt(k, r, SUBJECT);
  const figure = (ff, b, which) => k.person({ key: `cmp-${which}`, x: b.x + b.w / 2, y: b.y + b.h * 0.95, h: b.h * 0.62, pose: which === 'after' ? 'cheer' : 'stand', mood: which === 'after' ? 'happy' : 'neutral' });
  if (technique(f, k, r, figure)) return;
  if (r.scene === 'a') idea(f, k);
  else if (r.scene === 'b') goal(f, k);
  else page(f, k, subject, r.scale);
  const fh = h * 0.36 * r.scale;
  annotate(f, k, r, { x: subject.x, y: subject.y - fh * 0.84 }, fh * 0.42, { seal: 'YES' });
}

// The page: a banner, a box and a cloud joined by an arrow, a list, icons farther back, and a person, the subject.
function page(f, k, subject, s) {
  const { w, h } = k.size;
  const at = (x, y) => ({ x: subject.x + (w * x - subject.x) * s, y: subject.y + (h * y - subject.y) * s });
  for (const [i, name] of ['star', 'clock', 'book'].entries()) k.icon(name, { key: `far-${i}`, ...at(0.08 + 0.12 * i, 0.12), size: h * 0.08 * s, z: 2.4, tone: 0.7 });
  k.banner({ key: 'banner', ...at(0.62, 0.12), text: 'Notes', size: h * 0.06 * s });
  const a = at(0.05, 0.3);
  const b = at(0.38, 0.3);
  const boxA = k.box({ key: 'box-a', x: a.x, y: a.y, w: w * 0.26 * s, h: h * 0.22 * s, title: 'Why', tint: 'highlight', size: h * 0.06 * s });
  const boxB = k.box({ key: 'box-b', x: b.x, y: b.y, w: w * 0.26 * s, h: h * 0.22 * s, kind: 'cloud', title: 'How', size: h * 0.06 * s });
  k.connect({ key: 'a-b', from: boxA, to: boxB });
  k.bullets({ key: 'list', ...at(0.08, 0.66), items: ['one', 'two', 'three'], size: h * 0.05 * s, marker: 'number' });
  k.person({ key: 'subject', x: subject.x, y: subject.y, h: h * 0.36 * s, pose: 'point', facing: -1 });
}

// A box with an idea in it: the part of the page a transition leaves.
function idea(f, k) {
  const { w, h } = k.size;
  const b = k.box({ key: 'a-box', x: w * 0.2, y: h * 0.22, w: w * 0.6, h: h * 0.56, kind: 'round', tint: 'highlight' });
  k.icon('bulb', { key: 'a-bulb', x: b.cx, y: b.cy, size: h * 0.3 });
}

// A cloud with a goal: the part of the page a transition arrives at.
function goal(f, k) {
  const { w, h } = k.size;
  const b = k.box({ key: 'b-cloud', x: w * 0.18, y: h * 0.2, w: w * 0.64, h: h * 0.6, kind: 'cloud' });
  k.icon('target', { key: 'b-target', x: b.cx, y: b.cy, size: h * 0.3 });
}
