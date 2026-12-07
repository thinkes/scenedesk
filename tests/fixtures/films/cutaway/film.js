// The cutaway test film: a pump cut open with a flow through it, gears turning, an exploded stack, callouts,
// dimensions, a detail circle, a spring, a title block, each transition the style draws, and the grid under a
// camera move.
import { defineFilm } from '/@scenedesk/engine/runtime/film.js';
import { cutaway } from '/@scenedesk/styles/cutaway/engine/index.js';

const tr = (kind, means, extra = {}) => ({ kind, dur: 1, means, why: `test of ${kind}`, ...extra });
defineFilm({
  style: cutaway(),
  shots: [
    { id: 's1', from: 0, module: './shots/pump.js', scene: 'pump', size: 'wide', angle: 'high' },
    { id: 's2', from: 3, module: './shots/gears.js', scene: 'gears', size: 'medium', angle: 'high', transition: tr('detail-view', 'scale', { at: [0.3, 0.45] }) },
    { id: 's3', from: 6, module: './shots/stack.js', scene: 'stack', size: 'wide', angle: 'high', transition: tr('scan-line', 'time') },
    { id: 's4', from: 9, module: './shots/pump.js', scene: 'pump', size: 'wide', angle: 'high', transition: tr('split', 'place') },
    { id: 's5', from: 12, module: './shots/gears.js', scene: 'gears', size: 'close', angle: 'high', transition: tr('zoom-through', 'scale'),
      camera: [{ at: 12, x: 0, y: 0, push: 0, why: 'at rest' }, { at: 13.9, x: 60, y: 20, push: 0.08, ease: 'inOut', why: 'in toward the mesh' }] },
    { id: 's6', from: 14, module: './shots/stack.js', scene: 'stack', size: 'wide', angle: 'high', transition: tr('match-cut', 'link') },
  ],
});
