// Flat sRGB patches, for the colour round trip.
import { defineFilm } from '/@scenedesk/engine/runtime/film.js';
import { plainStyle } from '/@scenedesk/engine/runtime/plain.js';

defineFilm({
  style: plainStyle(),
  shots: [{ id: 's1', from: 0, module: './shots/bars.js', scene: 'bars', size: 'wide', angle: 'eye' }],
});
