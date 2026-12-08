// Cover for an evolution-arena film: centered aurora showcase title inside safe area.
import { defineCover } from '/@scenedesk/engine/runtime/cover.js';
import { evolutionArena } from '/@scenedesk/styles/evolution-arena/engine/index.js';

const film = await (await fetch('./film.json')).json();

defineCover({
  style: evolutionArena(),
  draw(k) {
    const { w, h } = k.size;
    k.text('cover-eyebrow', 'EVOLUTION CHRONICLE · LIVE COMPARISON', {
      x: w / 2, y: h * 0.32, size: Math.round(h * 0.026), role: 'seal', align: 'center', color: '#2dd4bf',
    });
    k.text('cover-title', film.title || 'Evolution Arena', {
      x: w / 2, y: h * 0.49, size: Math.round(h * 0.088), role: 'title', weight: 700, align: 'center', color: '#f4f7fc',
    });
    k.text('cover-sub', 'Side-by-side multi-generation showcase', {
      x: w / 2, y: h * 0.63, size: Math.round(h * 0.032), role: 'label', align: 'center', color: '#cbd5e1',
    });
  },
});
