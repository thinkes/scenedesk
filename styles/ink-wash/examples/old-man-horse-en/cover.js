// The cover: the frontier at dusk, the old man with his staff looking after a horse far off toward the wall, the
// title in two lines in the empty sky, and the seal. Laid out from the frame and its safe area.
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
    k.horse({ key: 'cover-horse', x: w * 0.8, y: h * 0.7, h: h * 0.06, facing: 1, gait: 'gallop', t: 0.35, z: 1, tone: 0.5 });
    oldMan(f, { x: w * 0.3, y: h * 0.885, h: h * 0.21, facing: 1, pose: 'point' });
    const size = Math.min(s.h * 0.13, s.w * 0.075);
    const x = w / 2;
    const y = s.y + s.h * 0.1;
    k.text('cover-title-1', 'The Old Man', { role: 'title', x, y, size, align: 'center' });
    k.text('cover-title-2', 'Lost His Horse', { role: 'title', x, y: y + size * 1.25, size, align: 'center' });
    k.mark('seal', { x, y: y + size * 2.55, size: size * 0.62, text: '塞翁失马', key: 'cover-seal' });
  },
});
