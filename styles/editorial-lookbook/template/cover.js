import { defineCover } from '/@scenedesk/engine/runtime/cover.js';
import { editorialLookbook } from '/@scenedesk/styles/editorial-lookbook/engine/index.js';

const film = await (await fetch('./film.json')).json();

defineCover({
  style: editorialLookbook(),
  draw(k) {
    const { w, h } = k.size;
    const s = k.safe;
    k.masthead({ key: 'c-m', title: 'LOOKBOOK', issue: 'NO. 01', season: 'EDITION' });
    const sz = Math.min(s.w / Math.max(8, [...film.title].length * 0.45), h * 0.092);
    k.text('c-title', film.title, { x: w / 2, y: s.y + s.h * 0.46, size: sz, role: 'title', align: 'center', maxWidth: s.w * 0.88 });
    k.text('c-sub', 'CRAFT · MATERIAL · FORM', { x: w / 2, y: s.y + s.h * 0.64, size: h * 0.028, role: 'label', align: 'center', color: k.tokens.ink2 });
  },
});
