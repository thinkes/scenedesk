// The cover, in every format the film is made in: the title typed on a label over a print and a document on the
// light table, laid out from the frame and its safe area so it holds in 16:9, 9:16 and 1:1.
import { defineCover } from '/@scenedesk/engine/runtime/cover.js';
import { archive } from '/@scenedesk/styles/archive/engine/index.js';

const film = await (await fetch('./film.json')).json();

defineCover({
  style: archive(),
  draw(k) {
    const { w, h } = k.size;
    const s = k.safe;
    const tall = h > w;
    k.document({ key: 'cover-doc', kind: 'letter', x: s.x + s.w * (tall ? 0.42 : 0.32), y: s.y + s.h * (tall ? 0.62 : 0.56), w: s.w * (tall ? 0.7 : 0.34), h: s.h * (tall ? 0.48 : 0.8), rotate: -4 });
    k.photo({ key: 'cover-print', x: s.x + s.w * (tall ? 0.6 : 0.66), y: s.y + s.h * (tall ? 0.36 : 0.46), w: s.w * (tall ? 0.62 : 0.36), h: s.h * (tall ? 0.34 : 0.62), rotate: 5 });
    const size = Math.min(s.w / Math.max(6, [...film.title].length * 0.62), h * (tall ? 0.06 : 0.085));
    k.label({ key: 'cover-title', x: w / 2, y: s.y + s.h * (tall ? 0.12 : 0.14), text: film.title, size });
    k.pin({ key: 'cover-pin', x: w / 2 - Math.min(s.w * 0.4, size * [...film.title].length * 0.32), y: s.y + s.h * (tall ? 0.12 : 0.14) });
  },
});
