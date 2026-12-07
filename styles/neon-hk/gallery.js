// Gallery art for neon-hk: wet-street bokeh, neon signboard, solitary figure, foreground doorframe & date stamp.
import { annotate, request, subjectAt, technique } from '/@scenedesk/library/gallery/parts.js';

const r = request(import.meta.url);
export const SUBJECT = { x: 0.48, y: 0.8 };

export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const subject = subjectAt(k, r, SUBJECT);
  const fig = (ff, b, which) => k.silhouette({ key: `cmp-${which}`, kind: which === 'after' ? 'table' : 'person', x: b.x + b.w / 2, y: b.y + b.h * 0.88, h: b.h * 0.56, t: f.lt });
  if (technique(f, k, r, fig)) return;
  k.bokeh({ key: 'g-bk', count: 16, t: f.lt });
  if (r.scene === 'a') {
    k.silhouette({ key: 'a-al', kind: 'alley', x: w * 0.5, y: h * 0.84, h: h * 0.54, t: f.lt });
    k.neonSign({ key: 'a-n', x: w * 0.74, y: h * 0.36, text: 'MIDNIGHT', color: 'crimson', t: f.lt });
    k.occlusion({ kind: 'doorframe', side: 'left', alpha: 0.7 });
    return;
  }
  if (r.scene === 'b') {
    k.silhouette({ key: 'b-tb', kind: 'table', x: w * 0.5, y: h * 0.82, h: h * 0.42, t: f.lt });
    k.timestamp({ key: 'b-ts', date: '1994.05.01', time: '23:58', place: 'KOWLOON' });
    k.occlusion({ kind: 'rain-glass', alpha: 0.65, t: f.lt });
    return;
  }
  k.silhouette({ key: 'g-p', kind: 'person', x: subject.x, y: subject.y, h: h * 0.44 * r.scale, t: f.lt });
  k.neonSign({ key: 'g-n', x: w * 0.76, y: h * 0.36, text: '2046', color: 'crimson', t: f.lt });
  k.timestamp({ key: 'g-ts', date: '1994.05.01', time: '23:58', place: 'CHUNGKING' });
  k.occlusion({ kind: 'doorframe', side: 'left', alpha: 0.68 });
  annotate(f, k, r, { x: subject.x, y: subject.y - h * 0.3 }, h * 0.14, { seal: '夜' });
}
