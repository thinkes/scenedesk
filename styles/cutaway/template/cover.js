// The cover, in every format the film is made in: the title in the drawing's title block over a machine cut open on
// the drafting grid, laid out from the frame and its safe area so it holds in 16:9, 9:16 and 1:1.
import { defineCover } from '/@scenedesk/engine/runtime/cover.js';
import { cutaway } from '/@scenedesk/styles/cutaway/engine/index.js';

const film = await (await fetch('./film.json')).json();

defineCover({
  style: cutaway(),
  draw(k) {
    const { w, h } = k.size;
    const s = k.safe;
    const tall = h > w;
    const size = Math.min(s.w / Math.max(5, [...film.title].length * 0.5), h * (tall ? 0.08 : 0.12));
    k.text('cover-title', film.title, { role: 'title', x: w / 2, y: s.y + s.h * (tall ? 0.14 : 0.16), size, align: 'center', maxWidth: s.w });
    const scale = (Math.min(s.w, s.h) / 1000) * (tall ? 3.2 : 2.9);
    k.machine({
      key: 'cover-machine', x: w / 2, y: s.y + s.h * (tall ? 0.62 : 0.7), scale, yaw: -30, pitch: 22, cut: 1, hidden: true,
      parts: [
        { id: 'casing', kind: 'cylinder', size: { r: 70, h: 160 }, wall: 10, cut: true, tint: 'steel' },
        { id: 'piston', kind: 'cylinder', size: { r: 58, h: 30 }, at: [0, 20, 0], tint: 'brass' },
        { id: 'inlet', kind: 'cylinder', size: { r: 16, h: 70 }, at: [-95, -50, 0], rotate: [0, 0, 90], tint: 'steel' },
        { id: 'outlet', kind: 'box', size: { w: 60, h: 26, d: 26 }, at: [100, -50, 0], tint: 'copper' },
      ],
    });
  },
});
