// Shot 3 (l05): counting — 9 in 10 land plants form mycorrhizal partnerships.
import { countGrid } from '/@scenedesk/techniques/counting/index.js';

export function draw(f) {
  const k = f.kit;
  const { h } = k.size;
  const s = k.safe;
  countGrid(k, f, {
    n: 10, cols: 5, highlight: 9,
    label: '8 to 9 in 10 land plants',
    box: { x: s.x + s.w * 0.06, y: s.y + s.h * 0.16, w: s.w * 0.58, h: s.h * 0.54 },
    labelSize: h * 0.052,
    p: f.between(0.3, 4.4),
  });
  // the count is what is heard here: the flower beside it, roots and all, grows quietly
  k.plant({ key: 's3-fl', kind: 'flower', x: s.x + s.w * 0.82, y: s.y + s.h * 0.68, h: s.h * 0.44, roots: 0.42, grow: f.between(0.8, 3.6), sound: null });
}
