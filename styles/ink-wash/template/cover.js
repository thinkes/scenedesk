// The cover, in every format the film is made in: the title in the calligraphy hand, a seal, and a landscape
// below, laid out from the frame and its safe area so it holds in 16:9, 9:16 and 1:1.
import { defineCover } from '/@scenedesk/engine/runtime/cover.js';
import { inkWash } from '/@scenedesk/styles/ink-wash/engine/index.js';

const film = await (await fetch('./film.json')).json();

defineCover({
  style: inkWash(),
  draw(k) {
    const { w, h } = k.size;
    const s = k.safe;
    const tall = h > w;
    k.mountains({ key: 'far', x: w * 0.5, y: h * (tall ? 0.82 : 0.78), w: w * 1.8, h: h * (tall ? 0.22 : 0.36), z: 2.6, tone: 0.5, peaks: 5, color: k.tokens.indigo });
    k.mountains({ key: 'near', x: w * 0.35, y: h * 1.02, w: w * 1.1, h: h * (tall ? 0.16 : 0.26), z: 1.3, tone: 0.85, peaks: 2 });
    const size = Math.min(s.w / Math.max(4, [...film.title].length * 1.1), h * 0.16);
    const y = s.y + (tall ? s.h * 0.3 : s.h * 0.32);
    k.text('cover-title', film.title, { role: 'title', x: w / 2, y, size, align: 'center', maxWidth: s.w });
    k.mark('seal', { x: w / 2, y: y + size * 1.05, size: size * 0.42, text: [...film.title].slice(0, 2).join(''), key: 'cover-seal' });
  },
});
