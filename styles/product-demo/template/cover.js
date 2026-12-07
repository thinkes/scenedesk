import { defineCover } from '/@scenedesk/engine/runtime/cover.js';
import { productDemo } from '/@scenedesk/styles/product-demo/engine/index.js';

const film = await (await fetch('./film.json')).json();

defineCover({
  style: productDemo(),
  draw(k) {
    const { w, h } = k.size;
    const s = k.safe;
    const sz = Math.min(s.w / Math.max(8, [...film.title].length * 0.46), h * 0.095);
    k.text('c-t', film.title, { x: w / 2, y: s.y + s.h * 0.44, size: sz, role: 'title', align: 'center', weight: 700, color: k.tokens.white, maxWidth: s.w * 0.9 });
    k.steps({ key: 'c-st', items: ['Design', 'Build', 'Ship'], active: 2, y: s.y + s.h * 0.68 });
  },
});
