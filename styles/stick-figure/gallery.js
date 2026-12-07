// The stick-figure gallery art (library/gallery/): small scenes with near and far layers, so that a camera move, a
// light, the air or a transition has something to act on: a person on a long line with a far ridge, a house and the
// sun (scroll), a person walking with a phone (a), a person waving at home under a clock (b). What a preview's
// query string asks for is in library/gallery/parts.js.
import { annotate, request, subjectAt, technique } from '/@scenedesk/library/gallery/parts.js';

const r = request(import.meta.url);

/** Where the subject stands, as a share of the frame. */
export const SUBJECT = { x: 0.62, y: 0.86 };

export function draw(f) {
  const k = f.kit;
  const { h } = k.size;
  const subject = subjectAt(k, r, SUBJECT);
  const figure = (ff, b, which) => k.figure({ key: `cmp-${which}`, x: b.x + b.w / 2, y: b.y + b.h * 0.92, h: b.h * 0.6, pose: which === 'after' ? 'cheer' : 'slump', mood: which === 'after' ? 'happy' : 'sad', t: ff.lt });
  if (technique(f, k, r, figure)) return;
  if (r.scene === 'a') street(f, k);
  else if (r.scene === 'b') home(f, k);
  else line(f, k, subject, r.scale);
  const fh = h * 0.4 * r.scale;
  annotate(f, k, r, { x: subject.x, y: subject.y - fh * 0.82 }, fh * 0.4, { seal: 'OK' });
}

// The long line: the sun and a ridge far off, a house farther than the subject, a person on the line, a stone near.
function line(f, k, subject, s) {
  const { w, h } = k.size;
  const at = (x, y) => ({ x: subject.x + (w * x - subject.x) * s, y: subject.y + (h * y - subject.y) * s });
  const sun = at(0.18, 0.2);
  k.stroke([[sun.x - 40 * s, sun.y], [sun.x + 40 * s, sun.y]], { key: 'sun-ray', width: 4, tone: 0.5, z: 3.2 });
  k.icon('clock', { key: 'sun', ...at(0.18, 0.2), size: h * 0.12 * s, z: 3.2, tone: 0.8 });
  k.stroke([at(-0.2, 0.72), at(0.1, 0.55), at(0.35, 0.66), at(0.6, 0.5), at(0.9, 0.62), at(1.2, 0.56)].map((p) => [p.x, p.y]), { key: 'ridge', width: 5, color: k.tokens.ink3, z: 2.2 });
  k.icon('house', { key: 'house', ...at(0.3, 0.74), size: h * 0.16 * s, z: 1.6 });
  k.ground({ key: 'ground', ...at(0.5, SUBJECT.y), w: w * 1.6 * s });
  k.figure({ key: 'subject', x: subject.x, y: subject.y, h: h * 0.4 * s, pose: 'stand', mood: 'neutral', facing: -1, t: f.lt });
  k.stroke([at(0.9, 0.98), at(0.94, 0.93), at(0.99, 0.98)].map((p) => [p.x, p.y]), { key: 'stone', width: 6, z: 0.95 });
}

// A person walking down the street with a phone: the place a transition leaves.
function street(f, k) {
  const { w, h } = k.size;
  k.ground({ key: 'a-ground', y: h * 0.86, w: w * 1.5 });
  k.stroke([[w * 0.05, h * 0.55], [w * 0.05, h * 0.86]], { key: 'a-post', width: 6, color: k.tokens.ink3, z: 1.4 });
  k.figure({ key: 'a-person', x: w * 0.45, y: h * 0.86, h: h * 0.45, pose: 'walk', mood: 'neutral', t: f.lt });
  k.icon('phone', { key: 'a-phone', x: w * 0.7, y: h * 0.4, size: h * 0.16, color: k.tokens.accent });
}

// A person at home under a clock, waving: the place a transition arrives at.
function home(f, k) {
  const { w, h } = k.size;
  k.ground({ key: 'b-ground', y: h * 0.86, w: w * 1.5 });
  k.icon('house', { key: 'b-house', x: w * 0.25, y: h * 0.66, size: h * 0.36, z: 1.3 });
  k.icon('clock', { key: 'b-clock', x: w * 0.75, y: h * 0.25, size: h * 0.16 });
  k.figure({ key: 'b-person', x: w * 0.6, y: h * 0.86, h: h * 0.42, pose: 'wave', mood: 'happy', facing: -1, t: f.lt });
}
