import { defineFilm } from '/@scenedesk/engine/runtime/film.js';
import { presetContext, usePreset } from '/@scenedesk/engine/runtime/library.js';
import { editorialLookbook } from '/@scenedesk/styles/editorial-lookbook/engine/index.js';

const settings = await (await fetch('/@settings')).json();
const timeline = await (await fetch('./timeline.json')).json();
const size = settings.size;
const whole = presetContext({ from: 'film.start', to: 'film.end', dur: timeline.duration, size, subject: { x: size.w * 0.35, y: size.h * 0.5 } });

defineFilm({
  style: editorialLookbook(),
  shots: [
    {
      id: 's01', from: 'film.start', module: './shots/s01.js', scene: 'spread', size: 'wide', angle: 'eye',
      camera: await usePreset('camera', 'establish-push', { push: 0.04 }, whole),
      light: await usePreset('light', 'day', {}, whole),
    },
  ],
});
