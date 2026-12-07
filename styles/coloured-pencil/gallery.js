// The coloured-pencil gallery art (library/gallery/): a world cut open with near and far parts, so that a camera
// move, a light, the air or a transition has something to act on: the ground in section with a tree and a flower
// (scroll), the sea under the sun (a), a cell under a lens (b). What a preview's query string asks for is in
// library/gallery/parts.js.
import { annotate, request, subjectAt, technique } from '/@scenedesk/library/gallery/parts.js';

const r = request(import.meta.url);

/** Where the subject stands, as a share of the frame. */
export const SUBJECT = { x: 0.62, y: 0.6 };

export function draw(f) {
  const k = f.kit;
  const { h } = k.size;
  const subject = subjectAt(k, r, SUBJECT);
  const figure = (ff, b, which) => k.plant({ key: `cmp-${which}`, kind: which === 'after' ? 'flower' : 'sprout', x: b.x + b.w / 2, y: b.y + b.h * 0.8, h: b.h * 0.6, roots: 0.3 });
  if (technique(f, k, r, figure)) return;
  if (r.scene === 'a') sea(f, k);
  else if (r.scene === 'b') lens(f, k);
  else ground(f, k, subject, r.scale);
  const fh = h * 0.36 * r.scale;
  annotate(f, k, r, { x: subject.x, y: subject.y - fh * 0.85 }, fh * 0.42, { seal: 'OK' });
}

// The ground cut open: the sun and a cloud far off, a tree, a flower (the subject) with its roots, the layers.
function ground(f, k, subject, s) {
  const { w, h } = k.size;
  const at = (x, y) => ({ x: subject.x + (w * x - subject.x) * s, y: subject.y + (h * y - subject.y) * s });
  k.sun({ key: 'sun', ...at(0.88, 0.14), r: h * 0.06 * s, z: 2.6 });
  k.cloud({ key: 'cloud', ...at(0.3, 0.16), w: w * 0.18 * s, z: 2.2 });
  const top = at(0, SUBJECT.y);
  k.strata({ key: 'layers', x: at(-0.1, 0).x, y: top.y, w: w * 1.2 * s, h: h * 0.5 * s, labels: false, layers: [{ h: 1, color: 'earth', texture: 'soil' }, { h: 1, color: 'sand', texture: 'sand' }, { h: 1, color: 'rock', texture: 'rock' }] });
  k.plant({ key: 'tree', kind: 'tree', ...at(0.22, SUBJECT.y), h: h * 0.42 * s, roots: 0.3 });
  k.plant({ key: 'subject', kind: 'flower', x: subject.x, y: subject.y, h: h * 0.36 * s, roots: 0.45 });
}

// The sea under the sun: the picture a transition leaves.
function sea(f, k) {
  const { w, h } = k.size;
  k.sun({ key: 'a-sun', x: w * 0.75, y: h * 0.24, r: h * 0.08 });
  k.cloud({ key: 'a-cloud', x: w * 0.3, y: h * 0.22, w: w * 0.22, rain: true });
  k.water({ key: 'a-sea', x: 0, y: h * 0.6, w, h: h * 0.4, t: f.lt });
}

// A cell under a lens: the picture a transition arrives at.
function lens(f, k) {
  const { w, h } = k.size;
  k.colour({ key: 'b-field', shape: { x: w / 2, y: h / 2, rx: h * 0.42, ry: h * 0.42 }, color: 'sky', alpha: 0.3 });
  k.cell({ key: 'b-cell', kind: 'plant', x: w / 2, y: h / 2, r: h * 0.22 });
}
