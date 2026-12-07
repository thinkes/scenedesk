// The cover, in every format the film is made in: the title in large pen letters, one person under it, laid out from
// the frame and its safe area so it holds in 16:9, 9:16 and 1:1.
import { defineCover } from '/@scenedesk/engine/runtime/cover.js';
import { stickFigure } from '/@scenedesk/styles/stick-figure/engine/index.js';

const film = await (await fetch('./film.json')).json();

defineCover({
  style: stickFigure(),
  draw(k) {
    const { w, h } = k.size;
    const s = k.safe;
    const tall = h > w;
    const size = Math.min(s.w / Math.max(4, [...film.title].length * 0.62), h * (tall ? 0.1 : 0.15));
    const y = s.y + s.h * (tall ? 0.3 : 0.3);
    k.text('cover-title', film.title, { role: 'title', x: w / 2, y, size, align: 'center', maxWidth: s.w, weight: 700 });
    // the underline is as long as the title is wide
    const half = Math.min(s.w, k.measure(film.title, { size, role: 'title', weight: 700, maxWidth: s.w })?.w ?? s.w * 0.6) / 2;
    k.mark('underline', { key: 'cover-underline', x: w / 2 - half, y: y + size * 0.85, x2: w / 2 + half, y2: y + size * 0.85, width: Math.max(8, size * 0.1) });
    k.ground({ key: 'cover-ground', y: s.y + s.h * 0.94, w: s.w * 0.9 });
    k.figure({ key: 'cover-person', x: w / 2, y: s.y + s.h * 0.94, h: s.h * (tall ? 0.34 : 0.4), pose: 'wave', mood: 'happy', t: 0.6 });
  },
});
