// The coloured-pencil test film: a cross-section, plants with roots, a leaf, cells, a cycle, labels, dots, the sun,
// a cloud and the sea, each transition the style draws, and the grain under a camera move.
import { defineFilm } from '/@scenedesk/engine/runtime/film.js';
import { colouredPencil } from '/@scenedesk/styles/coloured-pencil/engine/index.js';

const tr = (kind, means) => ({ kind, dur: 1, means, why: `test of ${kind}` });
defineFilm({
  style: colouredPencil(),
  shots: [
    { id: 's1', from: 0, module: './shots/ground.js', scene: 'ground', size: 'wide', angle: 'eye' },
    { id: 's2', from: 3, module: './shots/life.js', scene: 'life', size: 'wide', angle: 'eye' },
    { id: 's3', from: 6, module: './shots/ground.js', scene: 'ground', size: 'medium', angle: 'eye', transition: tr('sink', 'place') },
    { id: 's4', from: 9, module: './shots/life.js', scene: 'life', size: 'wide', angle: 'eye', transition: tr('colour-wash', 'time') },
    { id: 's5', from: 12, module: './shots/ground.js', scene: 'ground', size: 'close', angle: 'eye', transition: tr('smudge', 'link'),
      camera: [{ at: 12, x: 0, y: 0, push: 0, why: 'at rest' }, { at: 13.9, x: 60, y: 20, push: 0.08, ease: 'inOut', why: 'in toward the roots' }] },
    { id: 's6', from: 14, module: './shots/life.js', scene: 'life', size: 'wide', angle: 'eye', transition: tr('zoom-through', 'scale') },
  ],
});
