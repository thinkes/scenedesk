// The film: its shots in order. Each shot starts at an anchor in the narration (docs/technique.md), draws with
// its module, and says its scene, size and angle; camera, light, time and atmosphere keys each give a why.
// Presets come from the library (`scenedesk library search …`). A sketchnote film is one page: plan where each
// part sits, follow the pen from part to part, and end by pulling back over the whole page (`summary-pull`).
// This starter is one shot over the whole timeline; replace it with the film's own shots once the treatment is
// written.
import { defineFilm } from '/@scenedesk/engine/runtime/film.js';
import { presetContext, usePreset } from '/@scenedesk/engine/runtime/library.js';
import { sketchnote } from '/@scenedesk/styles/sketchnote/engine/index.js';

const settings = await (await fetch('/@settings')).json();
const timeline = await (await fetch('./timeline.json')).json();
const size = settings.size;
const whole = presetContext({ from: 'film.start', to: 'film.end', dur: timeline.duration, size, subject: { x: size.w * 0.5, y: size.h * 0.5 } });

defineFilm({
  style: sketchnote(),
  shots: [
    {
      id: 's01', from: 'film.start', module: './shots/s01.js', scene: 'page', size: 'wide', angle: 'eye',
      camera: await usePreset('camera', 'hold-breathe', { push: 0.02 }, whole),
    },
  ],
});
