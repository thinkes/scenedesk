// The cover: the frontier at dusk, the old man pointing after a horse far off toward the wall; in the sky on the
// right, the title in one tall column, as on a scroll, with the hook in a narrow column beside it and the seal at
// its foot. Laid out from the frame and its safe area; the columns are aligned to their right edge, not centred.
import { defineCover } from '/@scenedesk/engine/runtime/cover.js';
import { inkWash } from '/@scenedesk/styles/ink-wash/engine/index.js';
import { frontier, home, oldMan } from './shots/land.js';

defineCover({
  style: inkWash(),
  light: [{ at: 0, warmth: 0.5, exposure: -0.15, dir: 250, elevation: 8, relief: 0.5, vignette: 0.15, why: 'dusk, as the story begins' }],
  draw(k, f) {
    const { w, h } = k.size;
    const s = k.safe;
    frontier(f, { grass: true });
    home(f);
    k.horse({ key: 'cover-horse', x: w * 0.62, y: h * 0.7, h: h * 0.06, facing: 1, gait: 'gallop', t: 0.35, z: 1, tone: 0.5 });
    oldMan(f, { x: w * 0.3, y: h * 0.885, h: h * 0.21, facing: 1, pose: 'point' });
    const size = Math.round(Math.min(s.h * 0.15, s.w * 0.11));
    const right = s.x + s.w;
    const top = s.y + s.h * 0.02;
    const step = size * 1.08;
    k.text('cover-title', '塞翁失马', { role: 'title', x: right, y: top + (step * 3) / 2 + size / 2, size, align: 'right', vertical: true });
    const small = Math.round(size * 0.4);
    const hook = '后半段很少有人讲完';
    k.text('cover-hook', hook, { role: 'label', x: right - size * 1.25, y: top + (small * 1.08 * (hook.length - 1)) / 2 + small / 2, size: small, align: 'right', vertical: true });
    k.mark('seal', { x: right - size / 2, y: top + step * 3 + size + size * 0.55, size: Math.round(size * 0.55), text: '焉知非福', key: 'cover-seal' });
  },
});
