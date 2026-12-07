// Shot 5 (l06): Step 2 — spot the real gaps using counting (2 highlighted gaps out of 6 pieces).
import { countGrid } from '/@scenedesk/techniques/counting/index.js';

export function draw(f) {
  const k = f.kit;
  const { h } = k.size;
  const s = k.safe;
  k.number({ key: 's5-n2', x: s.x + s.w * 0.1, y: s.y + s.h * 0.14, n: 2, r: h * 0.042, p: f.between(0.2, 1.0) });
  k.text('s5-hd', 'Spot the real gaps', { x: s.x + s.w * 0.16, y: s.y + s.h * 0.14, size: h * 0.056, role: 'title', align: 'left', reveal: 'write', p: f.between(0.3, 1.5) });
  countGrid(k, f, {
    n: 6, cols: 3, highlight: 2,
    label: 'The exact spots you stalled',
    box: { x: s.x + s.w * 0.12, y: s.y + s.h * 0.28, w: s.w * 0.52, h: s.h * 0.44 },
    labelSize: h * 0.044,
    p: f.between(1.0, 4.4),
  });
  k.icon('magnifier', { key: 's5-mag', x: s.x + s.w * 0.8, y: s.y + s.h * 0.52, size: h * 0.2, p: f.between(1.8, 3.2) });
}
