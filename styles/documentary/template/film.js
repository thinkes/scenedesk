import { defineFilm } from '/@scenedesk/engine/runtime/film.js';
import { presetContext, usePreset } from '/@scenedesk/engine/runtime/library.js';
import { documentary } from '/@scenedesk/styles/documentary/engine/index.js';

const settings = await (await fetch('/@settings')).json();
const timeline = await (await fetch('./timeline.json')).json();
const size = settings.size;
const whole = presetContext({ from: 'film.start', to: 'film.end', dur: timeline.duration, size, subject: { x: size.w / 2, y: size.h / 2 } });

defineFilm({
  style: documentary(),
  shots: [
    {
      id: 's01', from: 'film.start', module: './shots/s01.js', scene: 'opening', size: 'wide', angle: 'eye',
      camera: await usePreset('camera', 'hold-breathe', { push: 0.015 }, whole),
      light: await usePreset('light', 'day', {}, whole),
    },
  ],
});
