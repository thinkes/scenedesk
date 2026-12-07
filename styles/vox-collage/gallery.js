import { annotate, request, subjectAt, technique } from '/@scenedesk/library/gallery/parts.js';

const r = request(import.meta.url);
export const SUBJECT = { x: 0.5, y: 0.5 };

export function draw(f) {
  const k = f.kit;
  const { h } = k.size;
  const subject = subjectAt(k, r, SUBJECT);
  const card = (ff, b, which) => k.clipping({ key: `cmp-${which}`, x: b.x + b.w * 0.06, y: b.y + b.h * 0.08, w: b.w * 0.88, h: b.h * 0.82, kicker: which, headline: which === 'after' ? '3.4× Growth' : 'Baseline', body: 'Verified survey' });
  if (technique(f, k, r, card)) return;
  if (r.scene === 'a') {
    k.highlight({ key: 'a-hl', text: 'Why this market shifted overnight' });
    return;
  }
  if (r.scene === 'b') {
    k.chart({ key: 'b-ch', x: k.safe.x + k.safe.w * 0.14, w: k.safe.w * 0.72, title: 'Adoption Index', unit: '%' });
    return;
  }
  k.clipping({ key: 'g-cl', kicker: 'INVESTIGATION', headline: '3× Faster Adoption', body: 'Across 40 teams measured in 2025.', source: 'Annual Data Brief' });
  k.chart({ key: 'g-ch', title: 'Share of Teams', unit: '%' });
  annotate(f, k, r, subject, h * 0.14, { seal: 'DATA' });
}
