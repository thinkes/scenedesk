// The cutaway gallery art (library/gallery/): a drawing on the drafting grid with near and far parts, so that a camera
// move, a light, the air or a transition has something to act on: a pump cut open with its flow and a gear train
// behind it (scroll), a gear pair with a detail circle (a), an exploded stack (b). What a preview's query string asks
// for is in library/gallery/parts.js.
import { annotate, during, request, subjectAt, technique } from '/@scenedesk/library/gallery/parts.js';

const r = request(import.meta.url);

/** Where the subject stands, as a share of the frame. */
export const SUBJECT = { x: 0.6, y: 0.58 };

export function draw(f) {
  const k = f.kit;
  const { h } = k.size;
  const subject = subjectAt(k, r, SUBJECT);
  const figure = (ff, b, which) => stack(k, `cmp-${which}`, b.x + b.w / 2, b.y + b.h * 0.62, (b.h / 1080) * 1.4, which === 'after' ? 1 : 0);
  if (technique(f, k, r, figure)) return;
  if (r.scene === 'a') gears(f, k);
  else if (r.scene === 'b') stack(k, 'b-stack', k.size.w / 2, h * 0.62, (h / 1080) * 2, 0.8);
  else bench(f, k, subject, r.scale);
  const fh = h * 0.3 * r.scale;
  annotate(f, k, r, { x: subject.x, y: subject.y - fh * 0.6 }, fh * 0.42, { seal: 'OK' });
}

// A pump cut open (the subject), its water flowing; a gear train far behind; callouts. In a recipe's `apart` part the
// pump comes apart instead of being cut open, and in its `together` part it goes back together.
function bench(f, k, subject, s) {
  const { w, h } = k.size;
  const u = (h / 1080) * s;
  const at = (x, y) => ({ x: subject.x + (w * x - subject.x) * s, y: subject.y + (h * y - subject.y) * s });
  const when = during(f, r);
  const explode = r.part === 'apart' ? when(0.05, 0.4) : r.part === 'together' ? 1 - when(0, 0.5) : 0;
  const far = at(0.18, 0.4);
  k.machine({ key: 'far-gears', ...far, z: 2.4, scale: u * 1.3, yaw: -20, pitch: 35, parts: [
    { id: 'g1', kind: 'gear', size: { r: 80, h: 22, teeth: 16 }, at: [-58, 0, 0], rotate: [0, f.t * 30, 0], tint: 'brass' },
    { id: 'g2', kind: 'gear', size: { r: 42, h: 22, teeth: 9 }, at: [66, 0, 0], rotate: [0, -f.t * 53 + 10, 0], tint: 'steel' },
  ] });
  const m = k.machine({ key: 'subject', x: subject.x, y: subject.y, scale: u * 2, yaw: -28, pitch: 20, cut: explode > 0 ? 0 : 1, explode, hidden: true, parts: [
    { id: 'casing', kind: 'cylinder', size: { r: 70, h: 160 }, wall: 10, cut: true, tint: 'steel' },
    { id: 'piston', kind: 'cylinder', size: { r: 58, h: 30 }, at: [0, 20 + 30 * Math.sin(f.t * 2), 0], explode: [0, 150, 0], tint: 'brass' },
    { id: 'rod', kind: 'cylinder', size: { r: 8, h: 140 }, at: [0, 100 + 30 * Math.sin(f.t * 2), 0], explode: [0, 230, 0], tint: 'iron' },
    { id: 'inlet', kind: 'cylinder', size: { r: 16, h: 70 }, at: [-95, -50, 0], rotate: [0, 0, 90], explode: [-90, 0, 0], tint: 'steel' },
    { id: 'outlet', kind: 'box', size: { w: 60, h: 26, d: 26 }, at: [100, -50, 0], explode: [90, 0, 0], tint: 'steel' },
  ] });
  const a = m.of('inlet', [0, 40, 0]);
  const b = m.of('casing', [0, -50, 0]);
  const c = m.of('outlet', [40, 0, 0]);
  if (explode === 0) k.flow({ key: 'water', path: [[a.x, a.y], [b.x, b.y], [c.x, c.y]], t: f.t, color: 'cold' });
  // the callout stays inside the frame however near the shot is
  const s0 = k.safe;
  k.callout({ key: 'piston', x: s0.x + s0.w * 0.86, y: s0.y + s0.h * 0.16, n: 1, text: 'piston', align: 'right', to: m.of('piston', [40, 15, 0]) });
}

// A gear pair with a detail circle on the mesh: the drawing a transition leaves.
function gears(f, k) {
  const { w, h } = k.size;
  const m = k.machine({ key: 'a-gears', x: w * 0.45, y: h * 0.52, scale: (h / 1080) * 2.4, yaw: -20, pitch: 35, parts: [
    { id: 'big', kind: 'gear', size: { r: 80, h: 22, teeth: 16 }, at: [-58, 0, 0], rotate: [0, f.lt * 40, 0], tint: 'brass' },
    { id: 'small', kind: 'gear', size: { r: 42, h: 22, teeth: 9 }, at: [66, 0, 0], rotate: [0, -f.lt * 71 + 10, 0], tint: 'steel' },
    { id: 'axle', kind: 'cylinder', size: { r: 9, h: 80 }, at: [-58, 0, 0], tint: 'iron' },
  ] });
  const mesh = m.of('small', [-42, 0, 0]);
  k.detail({ key: 'a-detail', x: mesh.x, y: mesh.y, r: h * 0.09, label: 'A' });
}

// A stack pulled apart: the drawing a transition arrives at, and each side of a comparison.
function stack(k, key, x, y, scale, explode) {
  k.machine({ key, x, y, scale, yaw: -35, pitch: 25, explode, parts: [
    { id: 'base', kind: 'box', size: { w: 220, h: 24, d: 160 }, tint: 'iron' },
    { id: 'cone', kind: 'cone', size: { r1: 60, r2: 20, h: 70 }, at: [0, 47, 0], explode: [0, 60, 0], tint: 'copper' },
    { id: 'cover', kind: 'cylinder', size: { r: 75, h: 110 }, at: [0, 67, 0], explode: [0, 140, 0], ghost: true, tint: 'glass' },
    { id: 'cap', kind: 'box', size: { w: 60, h: 20, d: 60 }, at: [0, 132, 0], explode: [0, 220, 0], tint: 'steel' },
  ] });
}
