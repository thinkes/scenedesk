import { defineFilm } from '/@scenedesk/engine/runtime/film.js';
import { presetContext, usePreset } from '/@scenedesk/engine/runtime/library.js';
import { diorama } from '/@scenedesk/styles/diorama/engine/index.js';

const settings = await (await fetch('/@settings')).json();
const timeline = await (await fetch('./timeline.json')).json();
const size = settings.size;
const whole = presetContext({ from: 'film.start', to: 'film.end', dur: timeline.duration, size, subject: { x: size.w / 2, y: size.h * 0.55 } });

defineFilm({
  style: diorama(),
  shots: [
    {
      id: 's01', from: 'film.start', module: './shots/s01.js', scene: 'lobby', size: 'wide', angle: 'eye',
      camera: await usePreset('camera', 'hold-breathe', { push: 0.012 }, whole),
      light: await usePreset('light', 'day', {}, whole),
      atmosphere: await usePreset('atmosphere', 'dust-in-light', { density: 0.3 }, whole),
    },
  ],
});
