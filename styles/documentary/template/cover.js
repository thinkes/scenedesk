import { defineCover } from '/@scenedesk/engine/runtime/cover.js';
import { documentary } from '/@scenedesk/styles/documentary/engine/index.js';

const film = await (await fetch('./film.json')).json();

defineCover({
  style: documentary(),
  draw(k) {
    const { w, h } = k.size;
    const s = k.safe;
    k.footage({ key: 'c-ft', t: 0 });
    const sz = Math.min(s.w / Math.max(8, [...film.title].length * 0.46), h * 0.09);
    k.slate({ key: 'c-sl', number: 'DOCUMENTARY', title: film.title, x: w / 2, y: s.y + s.h * 0.48, size: sz });
  },
});
