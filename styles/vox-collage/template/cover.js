import { defineCover } from '/@scenedesk/engine/runtime/cover.js';
import { voxCollage } from '/@scenedesk/styles/vox-collage/engine/index.js';

const film = await (await fetch('./film.json')).json();

defineCover({
  style: voxCollage(),
  draw(k) {
    const { w, h } = k.size;
    const s = k.safe;
    const sz = Math.min(s.w / Math.max(8, [...film.title].length * 0.48), h * 0.095);
    k.highlight({ key: 'c-hl', text: film.title, x: w / 2, y: s.y + s.h * 0.48, size: sz });
  },
});
