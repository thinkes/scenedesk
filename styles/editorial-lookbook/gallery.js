// Gallery art for editorial-lookbook: asymmetric print spread with plate, serif display title and material specs.
import { annotate, request, subjectAt, technique } from '/@scenedesk/library/gallery/parts.js';

const r = request(import.meta.url);
export const SUBJECT = { x: 0.32, y: 0.52 };

export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const s = k.safe;
  const subject = subjectAt(k, r, SUBJECT);
  const sample = (ff, b, which) => k.plate({ key: `cmp-${which}`, x: b.x + b.w * 0.08, y: b.y + b.h * 0.1, w: b.w * 0.84, h: b.h * 0.72, number: which === 'after' ? 'FIG. 02' : 'FIG. 01', caption: which === 'after' ? 'Finished glaze' : 'Raw clay', tint: which === 'after' ? 'clay' : 'mat' });
  if (technique(f, k, r, sample)) return;
  if (r.scene === 'a') {
    k.masthead({ key: 'a-m', title: 'ATELIER', issue: 'NO. 01', season: 'AUTUMN' });
    k.plate({ key: 'a-p', x: s.x + s.w * 0.18, y: s.y + s.h * 0.14, w: s.w * 0.64, h: s.h * 0.7, number: 'FIG. 01', caption: 'Hand-thrown stoneware' });
    return;
  }
  if (r.scene === 'b') {
    k.quote({ key: 'b-q', text: 'Made to age with daily use.', by: 'Series 01 · Kyoto' });
    return;
  }
  k.masthead({ key: 'g-m', title: 'SERIES 01', issue: 'ISSUE 04', season: 'AUTUMN / WINTER' });
  k.plate({ key: 'g-p', x: s.x, y: s.y + s.h * 0.13, w: s.w * 0.44 * r.scale, h: s.h * 0.74 * r.scale, number: 'FIG. 01', caption: 'Matte ceramic carafe' });
  k.text('g-t', 'Quiet Form', { x: s.x + s.w * 0.52, y: s.y + s.h * 0.28, size: h * 0.075, role: 'title', align: 'left' });
  k.spec({ key: 'g-s', x: s.x + s.w * 0.52, y: s.y + s.h * 0.48, w: s.w * 0.44, items: [{ label: 'Origin', value: 'Yunnan' }, { label: 'Weight', value: '240 g' }, { label: 'Finish', value: 'Matte ash' }] });
  k.swatch({ key: 'g-sw', x: s.x + s.w * 0.52, y: s.y + s.h * 0.8, colors: ['clay', 'olive', 'slate'] });
  annotate(f, k, r, subject, h * 0.14, { seal: 'EDITION' });
}
