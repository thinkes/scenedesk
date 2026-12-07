// The film: its shots in order. Each shot starts at an anchor in the narration (docs/technique.md), draws with
// its module, and says its scene, size and angle; camera, light, time and atmosphere keys each give a why.
// Presets come from the library (`scenedesk library search …`). This starter is one establishing shot over the
// whole timeline; replace it with the film's own shots once the treatment is written.
import { defineFilm } from '/@scenedesk/engine/runtime/film.js';
import { presetContext, usePreset } from '/@scenedesk/engine/runtime/library.js';
import { inkWash } from '/@scenedesk/styles/ink-wash/engine/index.js';

const settings = await (await fetch('/@settings')).json();
const timeline = await (await fetch('./timeline.json')).json();
const size = settings.size;
const whole = presetContext({ from: 'film.start', to: 'film.end', dur: timeline.duration, size, subject: { x: size.w * 0.62, y: size.h * 0.7 } });

defineFilm({
  style: inkWash(),
  shots: [
    {
      id: 's01', from: 'film.start', module: './shots/s01.js', scene: 'landscape', size: 'wide', angle: 'eye',
      camera: await usePreset('camera', 'establish-push', { push: 0.06 }, whole),
      atmosphere: await usePreset('atmosphere', 'mist-drift', { density: 0.5 }, whole),
    },
  ],
});
