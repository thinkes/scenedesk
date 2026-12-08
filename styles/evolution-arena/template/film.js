// Starter evolution-arena film: 3D split-hero blueprint cold open -> portal-zoom -> 3-lane synchronous arena.
import { defineFilm } from '/@scenedesk/engine/runtime/film.js';
import { presetContext, usePreset } from '/@scenedesk/engine/runtime/library.js';
import { evolutionArena } from '/@scenedesk/styles/evolution-arena/engine/index.js';

const { size } = await (await fetch('/@settings')).json();
const c1 = presetContext({ from: 'film.start', to: 4.8, dur: 4.8, size });
const c2 = presetContext({ from: 4.8, to: 'film.end', dur: 14.4, size });

defineFilm({
  style: evolutionArena(),
  shots: [
    {
      id: 's01',
      from: 'film.start',
      to: 4.8,
      module: './shots/s01.js',
      scene: 'cold-open',
      size: 'wide',
      angle: 'eye',
      camera: await usePreset('camera', 'hold-breathe', { push: 0.01 }, c1),
      light: await usePreset('light', 'day', {}, c1),
    },
    {
      id: 's02',
      from: 4.8,
      to: 'film.end',
      module: './shots/s02.js',
      scene: 'arena',
      size: 'wide',
      angle: 'eye',
      transition: await usePreset('transition', 'portal-zoom', { means: 'scale' }, c2),
      camera: await usePreset('camera', 'hold-breathe', { push: 0.006 }, c2),
      light: await usePreset('light', 'day', {}, c2),
    },
  ],
});
