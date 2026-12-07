import { annotate, request, subjectAt, technique } from '/@scenedesk/library/gallery/parts.js';

const r = request(import.meta.url);
export const SUBJECT = { x: 0.5, y: 0.5 };

export function draw(f) {
  const k = f.kit;
  const { h } = k.size;
  const subject = subjectAt(k, r, SUBJECT);
  const block = (ff, b, which) => k.excerpt({ key: `cmp-${which}`, text: which === 'after' ? 'Field report 2024' : 'Archive record 1974', source: 'Survey', x: b.x + b.w / 2, y: b.y + b.h * 0.5, w: b.w * 0.82, size: h * 0.036 });
  if (technique(f, k, r, block)) return;
  k.footage({ key: 'g-ft', t: f.lt });
  if (r.scene === 'a') {
    k.slate({ key: 'a-sl', number: 'Part I', title: 'The Last Glacier Station', year: '1974 — 2024' });
    return;
  }
  if (r.scene === 'b') {
    k.excerpt({ key: 'b-ex', text: 'Every measurement was written in pencil so frost could not freeze the ink.', source: 'Field Log No. 14' });
    return;
  }
  k.citation({ key: 'g-cit', source: 'Alpine Hydrological Archive', year: '1982' });
  k.slate({ key: 'g-sl', number: 'Chapter I', title: 'Measuring Time in Ice', y: h * 0.42 });
  k.lowerThird({ key: 'g-lt', name: 'Dr. Mei-Ling Chen', role: 'Glaciologist', org: 'Highland Observatory' });
  annotate(f, k, r, subject, h * 0.14, { seal: 'ARCHIVE' });
}
