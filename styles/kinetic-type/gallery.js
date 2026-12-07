// Gallery art for kinetic-type: bold metric, feature cards, and a clean commercial contrast pair.
import { annotate, request, subjectAt, technique } from '/@scenedesk/library/gallery/parts.js';

const r = request(import.meta.url);
export const SUBJECT = { x: 0.5, y: 0.5 };

export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const s = k.safe;
  const subject = subjectAt(k, r, SUBJECT);
  const block = (ff, b, which) => k.card({ key: `cmp-${which}`, x: b.x + b.w * 0.08, y: b.y + b.h * 0.14, w: b.w * 0.84, h: b.h * 0.72, tag: which, title: which === 'after' ? '3.2× faster' : 'Old workflow', accent: which === 'after' ? 'accent' : 'ink3' });
  if (technique(f, k, r, block)) return;
  if (r.scene === 'a') {
    k.headline({ key: 'a-h', text: 'LESS NOISE.', sub: 'BUILT FOR SPEED', x: w / 2, y: h * 0.44, accent: 'accent' });
    return;
  }
  if (r.scene === 'b') {
    k.counter({ key: 'b-c', from: 0, to: 98, suffix: '%', label: 'FASTER RENDER', x: w / 2, y: h * 0.45 });
    return;
  }
  k.headline({ key: 'g-h', text: 'SHIP IN SECONDS', x: subject.x, y: s.y + s.h * 0.24, size: h * 0.095 * r.scale, accent: 'accent' });
  k.card({ key: 'g-c1', x: s.x + s.w * 0.06, y: s.y + s.h * 0.46, w: s.w * 0.4, h: s.h * 0.38, tag: '01 · SPEED', title: '10× Faster', body: 'Deterministic pipeline' });
  k.card({ key: 'g-c2', x: s.x + s.w * 0.54, y: s.y + s.h * 0.46, w: s.w * 0.4, h: s.h * 0.38, tag: '02 · CLARITY', title: 'Zero Clutter', body: 'Readable on mute', accent: 'cobalt' });
  annotate(f, k, r, subject, h * 0.16, { seal: 'LIVE' });
}
