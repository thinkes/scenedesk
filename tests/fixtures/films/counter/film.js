// Six shots over 240 frames; every frame shows its own index as 12 binary blocks (white = 1).
import { defineFilm } from '/@scenedesk/engine/runtime/film.js';
import { plainStyle } from '/@scenedesk/engine/runtime/plain.js';

const from = [0, 1.5, 3, 5, 6.5, 8];
defineFilm({
  style: plainStyle(),
  shots: from.map((t, i) => ({ id: `s${i + 1}`, from: t, module: './shots/count.js', scene: `scene-${i}`, size: 'wide', angle: 'eye' })),
});
