// The film: its shots in order. Each shot starts at an anchor in the narration (docs/technique.md), draws with
// its module, and says its scene, size and angle; camera, light, time and atmosphere keys each give a why.
// Presets come from the library (`scenedesk library search …`). In coloured pencil, outline first and colour as
// each thing is named; open a world in cross-section and sink through it. This starter is one shot over the whole
// timeline; replace it with the film's own shots once the treatment is written.
import { defineFilm } from '/@scenedesk/engine/runtime/film.js';
import { presetContext, usePreset } from '/@scenedesk/engine/runtime/library.js';
import { colouredPencil } from '/@scenedesk/styles/coloured-pencil/engine/index.js';

const settings = await (await fetch('/@settings')).json();
const timeline = await (await fetch('./timeline.json')).json();
const size = settings.size;
const whole = presetContext({ from: 'film.start', to: 'film.end', dur: timeline.duration, size, subject: { x: size.w * 0.4, y: size.h * 0.55 } });

defineFilm({
  style: colouredPencil(),
  shots: [
    {
      id: 's01', from: 'film.start', module: './shots/s01.js', scene: 'ground', size: 'wide', angle: 'eye',
      camera: await usePreset('camera', 'establish-push', { push: 0.05 }, whole),
      light: await usePreset('light', 'day', {}, whole),
    },
  ],
});
