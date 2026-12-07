// The techniques test film: one shot for each technique, through the ink-wash style.
import { defineFilm } from '/@scenedesk/engine/runtime/film.js';
import { inkWash } from '/@scenedesk/styles/ink-wash/engine/index.js';

defineFilm({
  style: inkWash(),
  shots: [
    { id: 's1', from: 'film.start', module: './shots/side.js', scene: 'side', size: 'wide', angle: 'eye' },
    { id: 's2', from: 'l02', module: './shots/count.js', scene: 'count', size: 'wide', angle: 'eye' },
    { id: 's3', from: 'l03', module: './shots/map.js', scene: 'map', size: 'wide', angle: 'eye' },
  ],
});
