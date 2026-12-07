// The stick-figure test film: people, a crowd, a bubble, icons and marks, and each transition the style draws.
import { defineFilm } from '/@scenedesk/engine/runtime/film.js';
import { stickFigure } from '/@scenedesk/styles/stick-figure/engine/index.js';

const tr = (kind, means) => ({ kind, dur: 1, means, why: `test of ${kind}` });
defineFilm({
  style: stickFigure(),
  shots: [
    { id: 's1', from: 0, module: './shots/people.js', scene: 'people', size: 'wide', angle: 'eye' },
    { id: 's2', from: 3, module: './shots/things.js', scene: 'things', size: 'wide', angle: 'eye' },
    { id: 's3', from: 6, module: './shots/people.js', scene: 'people', size: 'medium', angle: 'eye', transition: tr('wipe', 'chapter') },
    { id: 's4', from: 9, module: './shots/things.js', scene: 'things', size: 'wide', angle: 'high', transition: tr('slide', 'place') },
    { id: 's5', from: 12, module: './shots/people.js', scene: 'people', size: 'close', angle: 'eye', transition: tr('iris', 'time') },
    { id: 's6', from: 14, module: './shots/things.js', scene: 'things', size: 'wide', angle: 'low', transition: tr('zoom-through', 'scale') },
  ],
});
