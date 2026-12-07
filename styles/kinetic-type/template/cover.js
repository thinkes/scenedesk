import { defineCover } from '/@scenedesk/engine/runtime/cover.js';
import { kineticType } from '/@scenedesk/styles/kinetic-type/engine/index.js';

const film = await (await fetch('./film.json')).json();

defineCover({
  style: kineticType(),
  draw(k) {
    const { w, h } = k.size;
    const s = k.safe;
    const size = Math.min(s.w / Math.max(8, [...film.title].length * 0.5), h * 0.1);
    k.headline({ key: 'c-head', text: film.title, x: w / 2, y: s.y + s.h * 0.44, size, accent: 'accent' });
    k.pill({ key: 'c-pill', text: 'NEW RELEASE', x: w / 2, y: s.y + s.h * 0.74 });
  },
});
