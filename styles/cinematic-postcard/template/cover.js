import { defineCover } from '/@scenedesk/engine/runtime/cover.js';
import { cinematicPostcard } from '/@scenedesk/styles/cinematic-postcard/engine/index.js';

const film = await (await fetch('./film.json')).json();

defineCover({
  style: cinematicPostcard({ letterbox: false }),
  draw(k) {
    const { w, h } = k.size;
    const s = k.safe;
    k.backdrop({ key: 'c-bg', t: 1 });
    const sz = Math.min(s.w / Math.max(8, [...film.title].length * 0.46), h * 0.095);
    k.chapterTitle({ key: 'c-t', title: film.title, sub: 'SCENIC FILM', x: w / 2, y: s.y + s.h * 0.45, size: sz });
  },
});
