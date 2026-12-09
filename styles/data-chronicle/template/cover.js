// Cover for a data-chronicle film: centered dark fintech headline inside safe area.
import { defineCover } from '/@scenedesk/engine/runtime/cover.js';
import { dataChronicle } from '/@scenedesk/styles/data-chronicle/engine/index.js';

const film = await (await fetch('./film.json')).json();

defineCover({
  style: dataChronicle(),
  draw(k) {
    const { w, h } = k.size;
    k.text('cover-eyebrow', 'DATA CHRONICLE · TIME-SERIES VISUALIZATION', {
      x: w / 2, y: h * 0.31, size: Math.round(h * 0.025), role: 'seal', align: 'center', color: '#38bdf8',
    });
    k.text('cover-title', film.title || 'Data Chronicle', {
      x: w / 2, y: h * 0.49, size: Math.round(h * 0.084), role: 'title', weight: 700, align: 'center', color: '#f3f7fd',
    });
    k.text('cover-sub', 'Replace shots/series.js with your own verified time-series dataset', {
      x: w / 2, y: h * 0.64, size: Math.round(h * 0.03), role: 'label', align: 'center', color: '#cbd5e1',
    });
  },
});
