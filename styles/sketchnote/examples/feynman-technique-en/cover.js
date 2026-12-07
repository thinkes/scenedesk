// The cover: ribbon banner, centered title, and four visual step icons on dot-grid paper.
import { defineCover } from '/@scenedesk/engine/runtime/cover.js';
import { sketchnote } from '/@scenedesk/styles/sketchnote/engine/index.js';

const film = await (await fetch('./film.json')).json();

defineCover({
  style: sketchnote(),
  draw(k) {
    const { w, h } = k.size;
    const s = k.safe;
    const tall = h > w;
    k.banner({ key: 'cover-banner', x: w / 2, y: s.y + s.h * (tall ? 0.15 : 0.16), text: 'TEST WHAT YOU KNOW', size: h * (tall ? 0.04 : 0.056), fill: 'accent' });
    const titleSize = Math.min(s.w / Math.max(8, [...film.title].length * 0.42), h * (tall ? 0.055 : 0.072));
    k.text('cover-title', film.title, { role: 'title', x: w / 2, y: s.y + s.h * (tall ? 0.30 : 0.34), size: titleSize, align: 'center', maxWidth: s.w * 0.92 });
    const icons = ['pencil', 'magnifier', 'book', 'bulb'];
    const bw = s.w * (tall ? 0.38 : 0.19);
    const bh = s.h * (tall ? 0.17 : 0.30);
    const boxes = icons.map((name, i) => {
      const col = tall ? i % 2 : i;
      const row = tall ? Math.floor(i / 2) : 0;
      const gx = tall ? s.x + s.w * (col ? 0.56 : 0.06) : s.x + s.w * (0.04 + col * 0.245);
      const gy = tall ? s.y + s.h * (0.46 + row * 0.23) : s.y + s.h * 0.54;
      const b = k.box({ key: `c${i}`, kind: 'round', x: gx, y: gy, w: bw, h: bh, tint: i === 1 ? 'highlight' : i === 3 ? 'accent' : undefined });
      k.icon(name, { key: `ci${i}`, x: b.cx, y: b.cy, size: Math.min(bw, bh) * 0.62 });
      return b;
    });
    if (!tall) for (let i = 0; i < 3; i++) k.connect({ key: `ca${i}`, from: boxes[i], to: boxes[i + 1], bend: 0.08 });
  },
});
