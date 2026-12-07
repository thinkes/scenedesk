// Shot 6 (l07): Step 3 — return to the source only for the gaps: the four-part loop (relation-map).
import { relationMap } from '/@scenedesk/techniques/relation-map/index.js';

export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const s = k.safe;
  k.number({ key: 's6-n3', x: s.x + s.w * 0.1, y: s.y + s.h * 0.12, n: 3, r: h * 0.04, p: f.between(0.2, 1.0) });
  k.text('s6-hd', 'Go back only for the gaps', { x: s.x + s.w * 0.16, y: s.y + s.h * 0.12, size: h * 0.052, role: 'title', align: 'left', reveal: 'write', p: f.between(0.3, 1.6) });
  const cx = w / 2;
  const cy = s.y + s.h * 0.56;
  const rx = s.w * 0.28;
  const ry = s.h * 0.22;
  const r = h * 0.068;
  relationMap(k, f, {
    labelSize: h * 0.036,
    appear: 0.7,
    nodes: [
      { id: 'explain', x: cx - rx, y: cy - ry * 0.2, r, label: 'Explain', at: 0.5, draw: (ff, n) => k.icon('pencil', { key: 'm-pen', x: n.x, y: n.y, size: n.r * 1.25, p: n.p }) },
      { id: 'gaps', x: cx, y: cy - ry, r, label: 'Spot gaps', at: 1.3, draw: (ff, n) => k.icon('magnifier', { key: 'm-mag', x: n.x, y: n.y, size: n.r * 1.25, p: n.p }) },
      { id: 'source', x: cx + rx, y: cy - ry * 0.2, r, label: 'Source', at: 2.2, draw: (ff, n) => k.icon('book', { key: 'm-book', x: n.x, y: n.y, size: n.r * 1.25, p: n.p }) },
      { id: 'click', x: cx, y: cy + ry, r, label: 'Click', at: 3.2, draw: (ff, n) => k.icon('check', { key: 'm-chk', x: n.x, y: n.y, size: n.r * 1.25, p: n.p }) },
    ],
    edges: [
      { from: 'explain', to: 'gaps', at: 1.0 },
      { from: 'gaps', to: 'source', at: 1.9 },
      { from: 'source', to: 'click', at: 2.9 },
      { from: 'click', to: 'explain', at: 3.8 },
    ],
  });
}
