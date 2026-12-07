// The film: its shots in order. Each shot starts at an anchor in the narration (docs/technique.md), draws with
// its module, and says its scene, size and angle; camera, light, time and atmosphere keys each give a why.
// Presets come from the library (`scenedesk library search …`). The archive looks down on a light table (angle
// `top`): lay the records as they are named, press the loupe on the detail, pin the reference beside it. This
// starter is one shot over the whole timeline; replace it with the film's own shots once the treatment is written.
import { defineFilm } from '/@scenedesk/engine/runtime/film.js';
import { presetContext, usePreset } from '/@scenedesk/engine/runtime/library.js';
import { archive } from '/@scenedesk/styles/archive/engine/index.js';

const settings = await (await fetch('/@settings')).json();
const timeline = await (await fetch('./timeline.json')).json();
const size = settings.size;
const whole = presetContext({ from: 'film.start', to: 'film.end', dur: timeline.duration, size, subject: { x: size.w * 0.45, y: size.h * 0.45 } });

defineFilm({
  style: archive(),
  shots: [
    {
      id: 's01', from: 'film.start', module: './shots/s01.js', scene: 'table', size: 'wide', angle: 'top',
      camera: await usePreset('camera', 'hold-breathe', { push: 0.02 }, whole),
    },
  ],
});
