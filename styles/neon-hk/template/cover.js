import { defineCover } from '/@scenedesk/engine/runtime/cover.js';
import { neonHk } from '/@scenedesk/styles/neon-hk/engine/index.js';

const film = await (await fetch('./film.json')).json();

defineCover({
  style: neonHk({ letterbox: false }),
  draw(k) {
    const { w, h } = k.size;
    const s = k.safe;
    k.bokeh({ key: 'c-bk', count: 20, t: 1.5 });
    k.silhouette({ key: 'c-p', kind: 'person', x: w * 0.5, y: h * 0.88, h: h * 0.42, t: 1.5 });
    const sz = Math.min(s.w / Math.max(8, [...film.title].length * 0.46), h * 0.095);
    k.monologue({ key: 'c-title', text: film.title, x: w / 2, y: s.y + s.h * 0.34, size: sz });
    k.timestamp({ key: 'c-ts', date: '23:59', time: 'RAIN', x: w / 2, y: s.y + s.h * 0.16, align: 'center' });
  },
});
