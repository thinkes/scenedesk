// The cover, in every format the film is made in: the title on a banner, a box of icons under it, laid out from
// the frame and its safe area so it holds in 16:9, 9:16 and 1:1.
import { defineCover } from '/@scenedesk/engine/runtime/cover.js';
import { sketchnote } from '/@scenedesk/styles/sketchnote/engine/index.js';

const film = await (await fetch('./film.json')).json();

defineCover({
  style: sketchnote(),
  draw(k) {
    const { w, h } = k.size;
    const s = k.safe;
    const tall = h > w;
    const size = Math.min(s.w / Math.max(5, [...film.title].length * 0.5), h * (tall ? 0.075 : 0.11));
    k.banner({ key: 'cover-title', x: w / 2, y: s.y + s.h * (tall ? 0.2 : 0.24), text: film.title, size });
    const bw = s.w * (tall ? 0.9 : 0.6);
    const bh = s.h * (tall ? 0.34 : 0.42);
    const b = k.box({ key: 'cover-box', x: w / 2 - bw / 2, y: s.y + s.h * (tall ? 0.42 : 0.48), w: bw, h: bh, kind: 'round', tint: 'highlight' });
    ['bulb', 'book', 'target'].forEach((name, i) => k.icon(name, { key: `cover-icon-${i}`, x: b.x + (b.w * (i + 0.5)) / 3, y: b.y + b.h / 2, size: Math.min(b.h * 0.6, b.w * 0.24) }));
  },
});
