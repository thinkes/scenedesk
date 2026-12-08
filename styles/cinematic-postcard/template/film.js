// Starter cinematic-postcard film: full-bleed horizon arc + curved serif title.
import { defineFilm } from '/@scenedesk/engine/runtime/film.js';
import { presetContext, usePreset } from '/@scenedesk/engine/runtime/library.js';
import { cinematicPostcard } from '/@scenedesk/styles/cinematic-postcard/engine/index.js';

const { size } = await (await fetch('/@settings')).json();
const c1 = presetContext({ from: 'film.start', to: 'film.end', dur: 4, size });

defineFilm({
  style: cinematicPostcard(),
  shots: [
    {
      id: 's01',
      from: 'film.start',
      module: './shots/s01.js',
      scene: 'horizon',
      size: 'wide',
      angle: 'eye',
      camera: await usePreset('camera', 'hold-breathe', { push: 0.02 }, c1),
      light: await usePreset('light', 'day', {}, c1),
    },
  ],
});
