// Gallery art for diorama: centered pastel dollhouse room, brass chapter card, figure and overhead flat-lay.
import { annotate, request, subjectAt, technique } from '/@scenedesk/library/gallery/parts.js';

const r = request(import.meta.url);
export const SUBJECT = { x: 0.5, y: 0.78 };

export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const subject = subjectAt(k, r, SUBJECT);
  const fig = (ff, b, which) => k.figure({ key: `cmp-${which}`, x: b.x + b.w / 2, y: b.y + b.h * 0.88, h: b.h * 0.58, coat: which === 'after' ? 'slate' : 'crimson' });
  if (technique(f, k, r, fig)) return;
  if (r.scene === 'a') {
    k.stage({ wall: 'blush' });
    k.chapterCard({ key: 'a-cc', number: 'CHAPTER I', title: 'The Grand Lobby', subtitle: 'ZUBROWKA · 1932' });
    return;
  }
  if (r.scene === 'b') {
    k.stage({ wall: 'mint', arch: false, lamp: false });
    k.flatlay({
      key: 'b-fl',
      items: [
        { kind: 'passport', label: 'Passport', color: 'crimson' },
        { kind: 'key', label: 'Room 402', color: 'mustard' },
        { kind: 'compass', label: 'Bearing', color: 'slate' },
      ],
    });
    return;
  }
  k.stage({ wall: 'blush' });
  k.figure({ key: 'g-fig', x: subject.x, y: subject.y, h: h * 0.44 * r.scale });
  k.placard({ key: 'g-pl', label: 'CONCIERGE DESK', value: 'ROOM 402 · CHECK-IN', y: k.safe.y + k.safe.h * 0.14 });
  annotate(f, k, r, { x: subject.x, y: subject.y - h * 0.3 }, h * 0.14, { seal: 'I' });
}
