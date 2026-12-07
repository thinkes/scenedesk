// Gallery art for film-noir: chiaroscuro window shafts, detective silhouette, typed case dossier & rain glass.
import { annotate, request, subjectAt, technique } from '/@scenedesk/library/gallery/parts.js';

const r = request(import.meta.url);
export const SUBJECT = { x: 0.36, y: 0.84 };

export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const subject = subjectAt(k, r, SUBJECT);
  const fig = (ff, b, which) => k.silhouette({ key: `cmp-${which}`, kind: which === 'after' ? 'lamp' : 'detective', x: b.x + b.w / 2, y: b.y + b.h * 0.88, h: b.h * 0.56 });
  if (technique(f, k, r, fig)) return;
  k.shadowRoom({ windowSide: 'left' });
  if (r.scene === 'a') {
    k.silhouette({ key: 'a-d', kind: 'detective', x: w * 0.38, y: h * 0.86, h: h * 0.48 });
    k.monologue({ key: 'a-m', text: 'Rain always remembers what the city tries to forget.', attribution: '02:14 AM · HARBOR PRECINCT' });
    k.rainWindow({ alpha: 0.6, t: f.lt });
    return;
  }
  if (r.scene === 'b') {
    k.silhouette({ key: 'b-l', kind: 'lamp', x: w * 0.3, y: h * 0.84, h: h * 0.58 });
    k.dossier({
      key: 'b-ds',
      header: 'CASE #409 · HARBOR PIER',
      lines: ['TIME: 02:14 AM', 'WITNESS: NONE', 'EVIDENCE: BRASS KEY'],
      stamp: 'OPEN',
    });
    return;
  }
  k.silhouette({ key: 'g-d', kind: 'detective', x: subject.x, y: subject.y, h: h * 0.46 * r.scale });
  k.dossier({
    key: 'g-ds',
    header: 'CASE #409 · MIDNIGHT',
    lines: ['SUBJECT: UNKNOWN', 'LAST SEEN: PIER 7', 'NOTE: RAIN NEVER STOPPED'],
    stamp: 'CONFIDENTIAL',
  });
  k.rainWindow({ alpha: 0.55, t: f.lt });
  annotate(f, k, r, { x: subject.x, y: subject.y - h * 0.32 }, h * 0.14, { seal: 'NOIR' });
}
