// The archive gallery art (library/gallery/): a light table with records near and far, so that a camera move, a
// light, the air or a transition has something to act on: a letter, a print, a card and a tag (scroll), a map and a
// ledger (a), a row of prints under the loupe (b). What a preview's query string asks for is in
// library/gallery/parts.js.
import { annotate, request, subjectAt, technique } from '/@scenedesk/library/gallery/parts.js';

const r = request(import.meta.url);

/** Where the subject lies, as a share of the frame. */
export const SUBJECT = { x: 0.64, y: 0.72 };

export function draw(f) {
  const k = f.kit;
  const { h } = k.size;
  const subject = subjectAt(k, r, SUBJECT);
  const figure = (ff, b, which) => k.photo({ key: `cmp-${which}`, x: b.x + b.w / 2, y: b.y + b.h / 2, w: b.w * 0.7, h: b.h * 0.7, rotate: which === 'after' ? 3 : -3, tone: which === 'after' ? 'sepia' : 'grey', enter: 'none' });
  if (technique(f, k, r, figure)) return;
  if (r.scene === 'a') maps(f, k);
  else if (r.scene === 'b') prints(f, k);
  else table(f, k, subject, r.scale);
  const fh = h * 0.3 * r.scale;
  annotate(f, k, r, { x: subject.x, y: subject.y - fh * 0.3 }, fh * 0.45, { seal: 'FILED' });
}

// The table: a letter, a print (the subject) and a card, a tag and a pin.
function table(f, k, subject, s) {
  const { w, h } = k.size;
  const at = (x, y) => ({ x: subject.x + (w * x - subject.x) * s, y: subject.y + (h * y - subject.y) * s });
  k.document({ key: 'far-card', kind: 'card', ...at(0.88, 0.2), w: w * 0.18 * s, h: h * 0.22 * s, rotate: 6, enter: 'none', z: 1.4 });
  k.document({ key: 'letter', kind: 'letter', ...at(0.28, 0.5), w: w * 0.3 * s, h: h * 0.78 * s, rotate: -3, enter: 'none' });
  k.photo({ key: 'subject', x: subject.x, y: subject.y - h * 0.22 * s, w: w * 0.3 * s, h: h * 0.48 * s, rotate: 3, enter: 'none' });
  const p = k.pin({ key: 'pin', ...at(0.86, 0.6) });
  k.tag({ key: 'tag', ...at(0.84, 0.74), text: 'ARC-0042', tie: p });
}

// A map and a ledger: the records a transition leaves.
function maps(f, k) {
  const { w, h } = k.size;
  k.document({ key: 'a-map', kind: 'map', x: w * 0.34, y: h * 0.5, w: w * 0.4, h: h * 0.62, rotate: -3, enter: 'none' });
  k.document({ key: 'a-ledger', kind: 'ledger', x: w * 0.72, y: h * 0.5, w: w * 0.26, h: h * 0.64, rotate: 4, enter: 'none' });
}

// A row of prints, one under the loupe: the records a transition arrives at.
function prints(f, k) {
  const { w, h } = k.size;
  const shots = [0.22, 0.5, 0.78].map((x, i) => k.photo({ key: `b-print${i}`, x: w * x, y: h * 0.48, w: w * 0.24, h: h * 0.4, rotate: [-4, 2, 5][i], enter: 'none' }));
  k.loupe({ key: 'b-loupe', x: shots[1].picture.x, y: shots[1].picture.y, r: h * 0.14, zoom: 2 });
}
