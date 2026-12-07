// The cover, in every format the film is made in: the title in the naturalist's hand over a flowering plant and the
// ground cut open under it, laid out from the frame and its safe area so it holds in 16:9, 9:16 and 1:1.
import { defineCover } from '/@scenedesk/engine/runtime/cover.js';
import { colouredPencil } from '/@scenedesk/styles/coloured-pencil/engine/index.js';

const film = await (await fetch('./film.json')).json();

defineCover({
  style: colouredPencil(),
  draw(k) {
    const { w, h } = k.size;
    const s = k.safe;
    const tall = h > w;
    const size = Math.min(s.w / Math.max(5, [...film.title].length * 0.5), h * (tall ? 0.08 : 0.12));
    k.text('cover-title', film.title, { role: 'title', x: w / 2, y: s.y + s.h * (tall ? 0.14 : 0.16), size, align: 'center', maxWidth: s.w });
    const ground = s.y + s.h * (tall ? 0.62 : 0.66);
    k.strata({ key: 'cover-ground', x: s.x, y: ground, w: s.w, h: s.y + s.h - ground, labels: false, layers: [{ h: 1, color: 'earth', texture: 'soil' }, { h: 1, color: 'rock', texture: 'rock' }] });
    k.plant({ key: 'cover-flower', kind: 'flower', x: w / 2, y: ground, h: s.h * (tall ? 0.3 : 0.36), roots: 0.5 });
    k.sun({ key: 'cover-sun', x: s.x + s.w * 0.84, y: s.y + s.h * (tall ? 0.32 : 0.36), r: h * 0.05 });
  },
});
