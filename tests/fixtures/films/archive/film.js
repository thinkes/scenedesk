// The archive test film: documents, prints, slides and negatives on the table, the loupe, tags, pins, stamps, tape,
// a redaction and the thread, the grease pencil's marks, and each transition the style draws.
import { defineFilm } from '/@scenedesk/engine/runtime/film.js';
import { archive } from '/@scenedesk/styles/archive/engine/index.js';

const tr = (kind, means) => ({ kind, dur: 1, means, why: `test of ${kind}` });
defineFilm({
  style: archive(),
  shots: [
    { id: 's1', from: 0, module: './shots/desk.js', scene: 'desk', size: 'wide', angle: 'top' },
    { id: 's2', from: 3, module: './shots/things.js', scene: 'things', size: 'wide', angle: 'top' },
    { id: 's3', from: 6, module: './shots/desk.js', scene: 'desk', size: 'medium', angle: 'top', transition: tr('slide-change', 'place') },
    { id: 's4', from: 9, module: './shots/things.js', scene: 'things', size: 'wide', angle: 'top', transition: tr('light-dim', 'time') },
    { id: 's5', from: 12, module: './shots/desk.js', scene: 'desk', size: 'close', angle: 'top', transition: tr('loupe-zoom', 'scale') },
    { id: 's6', from: 14, module: './shots/things.js', scene: 'things', size: 'wide', angle: 'top', transition: tr('zoom-through', 'scale') },
  ],
});
