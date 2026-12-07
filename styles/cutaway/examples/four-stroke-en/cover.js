// The cover: centered title above a cut-open engine cylinder, brass piston, and copper timing gear on drafting paper.
import { defineCover } from '/@scenedesk/engine/runtime/cover.js';
import { cutaway } from '/@scenedesk/styles/cutaway/engine/index.js';

const film = await (await fetch('./film.json')).json();

defineCover({
  style: cutaway(),
  draw(k) {
    const { w, h } = k.size;
    const s = k.safe;
    const tall = h > w;
    const titleSize = Math.min(s.w / Math.max(8, [...film.title].length * 0.44), h * (tall ? 0.068 : 0.092));
    k.text('cover-title', film.title, { role: 'title', x: w / 2, y: s.y + s.h * (tall ? 0.14 : 0.16), size: titleSize, align: 'center', maxWidth: s.w * 0.92 });
    const scale = (Math.min(s.w, s.h) / 1000) * (tall ? 2.8 : 2.6);
    const m = k.machine({
      key: 'cover-eng', x: w * 0.48, y: s.y + s.h * (tall ? 0.62 : 0.68), scale, yaw: -28, pitch: 22, cut: 1, hidden: true,
      parts: [
        { id: 'cyl', kind: 'cylinder', size: { r: 72, h: 165 }, wall: 11, cut: true, tint: 'steel' },
        { id: 'piston', kind: 'cylinder', size: { r: 58, h: 36 }, at: [0, 14, 0], tint: 'brass' },
        { id: 'inlet', kind: 'cylinder', size: { r: 16, h: 72 }, at: [-98, 52, 0], rotate: [0, 0, 90], tint: 'steel' },
        { id: 'exhaust', kind: 'cylinder', size: { r: 16, h: 72 }, at: [98, 52, 0], rotate: [0, 0, 90], tint: 'copper' },
        { id: 'gear', kind: 'gear', size: { r: 62, h: 20, teeth: 14 }, at: [148, -62, 0], tint: 'brass' },
      ],
    });
    const a = m.of('inlet', [0, 38, 0]);
    const b = m.of('cyl', [0, 48, 0]);
    const c = m.of('exhaust', [0, -38, 0]);
    k.flow({ key: 'c-cold', path: [[a.x, a.y], [b.x, b.y]], t: 0.4, color: 'cold' });
    k.flow({ key: 'c-hot', path: [[b.x, b.y], [c.x, c.y]], t: 0.4, color: 'hot' });
  },
});
