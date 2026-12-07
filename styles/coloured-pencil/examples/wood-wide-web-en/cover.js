// The cover: centered naturalist title above a forest tree and shaded sapling linked beneath the soil.
import { defineCover } from '/@scenedesk/engine/runtime/cover.js';
import { colouredPencil } from '/@scenedesk/styles/coloured-pencil/engine/index.js';

const film = await (await fetch('./film.json')).json();

defineCover({
  style: colouredPencil(),
  draw(k) {
    const { w, h } = k.size;
    const s = k.safe;
    const tall = h > w;
    const titleSize = Math.min(s.w / Math.max(8, [...film.title].length * 0.44), h * (tall ? 0.068 : 0.088));
    k.text('cover-title', film.title, { role: 'title', x: w / 2, y: s.y + s.h * (tall ? 0.14 : 0.16), size: titleSize, align: 'center', maxWidth: s.w * 0.92 });
    const ground = s.y + s.h * (tall ? 0.62 : 0.66);
    k.strata({ key: 'c-strata', x: s.x, y: ground, w: s.w, h: s.y + s.h - ground, labels: false, layers: [{ h: 1, color: 'earth', texture: 'soil' }, { h: 1, color: 'rock', texture: 'rock' }] });
    k.plant({ key: 'c-tree', kind: 'tree', x: s.x + s.w * 0.34, y: ground, h: s.h * (tall ? 0.32 : 0.42), roots: 0.45 });
    k.plant({ key: 'c-sap', kind: 'sprout', x: s.x + s.w * 0.64, y: ground, h: s.h * (tall ? 0.18 : 0.24), roots: 0.75 });
    k.sun({ key: 'c-sun', x: s.x + s.w * 0.84, y: s.y + s.h * (tall ? 0.32 : 0.36), r: h * 0.05 });
    // fungal threads joining the tree and sapling underground
    k.stroke([[s.x + s.w * 0.38, ground + s.h * 0.12], [s.x + s.w * 0.5, ground + s.h * 0.16], [s.x + s.w * 0.62, ground + s.h * 0.11]], { key: 'c-web', color: 'sun', width: Math.max(3, h * 0.004) });
  },
});
