// The cover: centered title above a Soho map and death ledger pinned together on the light table.
import { defineCover } from '/@scenedesk/engine/runtime/cover.js';
import { archive } from '/@scenedesk/styles/archive/engine/index.js';

const film = await (await fetch('./film.json')).json();

defineCover({
  style: archive(),
  draw(k) {
    const { w, h } = k.size;
    const s = k.safe;
    const tall = h > w;
    const titleSize = Math.min(s.w / Math.max(8, [...film.title].length * 0.46), h * (tall ? 0.068 : 0.09));
    k.text('cover-title', film.title, { role: 'title', x: w / 2, y: s.y + s.h * (tall ? 0.14 : 0.16), size: titleSize, align: 'center', maxWidth: s.w * 0.92 });
    const map = k.document({ key: 'c-map', kind: 'map', x: w * (tall ? 0.5 : 0.56), y: s.y + s.h * (tall ? 0.58 : 0.62), w: s.w * (tall ? 0.78 : 0.52), h: s.h * (tall ? 0.42 : 0.56), rotate: -2 });
    const led = k.document({ key: 'c-led', kind: 'ledger', x: w * (tall ? 0.28 : 0.25), y: s.y + s.h * (tall ? 0.68 : 0.64), w: s.w * (tall ? 0.36 : 0.24), h: s.h * (tall ? 0.32 : 0.48), rotate: 4 });
    const p1 = k.pin({ key: 'c-p1', x: map.x, y: map.y });
    const p2 = k.pin({ key: 'c-p2', x: led.x + led.w * 0.15, y: led.y - led.h * 0.2 });
    k.thread({ key: 'c-th', from: p1, to: p2 });
    k.loupe({ key: 'c-loupe', x: map.x + map.w * 0.06, y: map.y - map.h * 0.05, r: h * (tall ? 0.1 : 0.13), zoom: 1.9 });
  },
});
