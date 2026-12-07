// The sketchnote test film: boxes, a banner, a list, numbers, connectors, people, icons and marks, each
// transition the style draws, and a pull-out to the whole page.
import { defineFilm } from '/@scenedesk/engine/runtime/film.js';
import { sketchnote } from '/@scenedesk/styles/sketchnote/engine/index.js';

const tr = (kind, means, extra = {}) => ({ kind, dur: 1, means, why: `test of ${kind}`, ...extra });
defineFilm({
  style: sketchnote(),
  shots: [
    { id: 's1', from: 0, module: './shots/page.js', scene: 'page', size: 'wide', angle: 'eye' },
    { id: 's2', from: 3, module: './shots/things.js', scene: 'things', size: 'wide', angle: 'eye' },
    { id: 's3', from: 6, module: './shots/page.js', scene: 'page', size: 'medium', angle: 'eye', transition: tr('page-turn', 'chapter') },
    { id: 's4', from: 9, module: './shots/things.js', scene: 'things', size: 'wide', angle: 'high', transition: tr('pan-along', 'place', { dir: 'up' }) },
    { id: 's5', from: 12, module: './shots/page.js', scene: 'page', size: 'close', angle: 'eye', transition: tr('highlight-wipe', 'contrast') },
    { id: 's6', from: 14, module: './shots/things.js', scene: 'things', size: 'wide', angle: 'low', transition: tr('zoom-through', 'scale'),
      camera: [{ at: 15, x: 0, y: 0, push: 0, why: 'at rest' }, { at: 17.5, x: 0, y: 0, push: -0.8, ease: 'inOut', why: 'out to the whole page: the summary' }] },
  ],
});
