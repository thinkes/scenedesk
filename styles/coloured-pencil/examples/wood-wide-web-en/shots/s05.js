// Shot 5 (l07): Simard et al. (1997) — side-by-side comparison of sunlit paper birch sending carbon to shaded Douglas fir.
import { sideBySide } from '/@scenedesk/techniques/side-by-side/index.js';

export function draw(f) {
  const k = f.kit;
  const { h } = k.size;
  const s = k.safe;
  const ground = s.y + s.h * 0.72;
  sideBySide(k, f, {
    reveal: 'left-first',
    p: f.between(0.25, 5.2),
    left: {
      title: 'Paper birch (sunlit)',
      draw(ff, b) {
        k.sun({ key: 's5-sun', x: b.x + b.w * 0.82, y: b.y + b.h * 0.14, r: h * 0.05, p: b.p });
        k.plant({ key: 's5-birch', kind: 'tree', x: b.x + b.w * 0.48, y: ground, h: b.h * 0.56, roots: 0.35, color: 'moss', grow: b.p });
      },
    },
    right: {
      title: 'Douglas fir (shaded)',
      draw(ff, b) {
        k.cloud({ key: 's5-cld', x: b.x + b.w * 0.52, y: b.y + b.h * 0.14, w: b.w * 0.42, p: b.p });
        k.plant({ key: 's5-fir', kind: 'sprout', x: b.x + b.w * 0.5, y: ground, h: b.h * 0.32, roots: 0.65, color: 'leaf', grow: b.p });
      },
    },
  });
  // underground fungal bridge carrying labelled carbon from left roots to right roots
  const bp = f.between(4.0, 6.8);
  if (bp > 0) {
    const y = ground + s.h * 0.13;
    k.mark('arrow', { key: 's5-flow', x: s.x + s.w * 0.28, y, x2: s.x + s.w * 0.7, y2: y, bow: 0.08, color: 'accent', p: bp });
    k.note({ key: 's5-lbl', x: s.x + s.w * 0.5, y: y + h * 0.06, text: 'Carbon via shared fungi (Simard, 1997)', align: 'center', p: f.between(5.0, 6.8) });
  }
}
