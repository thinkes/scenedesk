import { annotate, request, subjectAt, technique } from '/@scenedesk/library/gallery/parts.js';

const r = request(import.meta.url);
export const SUBJECT = { x: 0.5, y: 0.5 };

export function draw(f) {
  const k = f.kit;
  const { h } = k.size;
  const subject = subjectAt(k, r, SUBJECT);
  const card = (ff, b, which) => k.location({ key: `cmp-${which}`, place: which === 'after' ? 'Dusk Valley' : 'Dawn Ridge', coords: '31.2°N 103.5°E', x: b.x + b.w / 2, y: b.y + b.h * 0.45, align: 'center' });
  if (technique(f, k, r, card)) return;
  k.backdrop({ key: 'g-bg', t: f.lt });
  if (r.scene === 'a') {
    k.location({ key: 'a-loc', place: 'NORTH PASS', coords: '46.54° N · 7.98° E', elevation: '2,410 M' });
    return;
  }
  if (r.scene === 'b') {
    k.chapterTitle({ key: 'b-ct', title: 'WHERE LIGHT STAYS', sub: 'WINTER JOURNEY' });
    return;
  }
  k.location({ key: 'g-loc', place: 'HIGHLAND RIDGE', coords: '27.81° N · 99.70° E', elevation: '3,280 M' });
  k.chapterTitle({ key: 'g-ct', title: 'BEFORE DUSK', sub: 'A JOURNEY THROUGH LIGHT' });
  k.stamp({ key: 'g-st', label: 'LOCAL TIME', value: '18:42' });
  annotate(f, k, r, subject, h * 0.16, { seal: 'VISTA' });
}
