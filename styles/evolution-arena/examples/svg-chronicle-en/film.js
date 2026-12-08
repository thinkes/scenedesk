// SVG Benchmark Chronicle — flagship 36 s 30fps voiceless showcase for the evolution-arena style.
import { defineFilm } from '/@scenedesk/engine/runtime/film.js';
import { presetContext, usePreset } from '/@scenedesk/engine/runtime/library.js';
import { evolutionArena } from '/@scenedesk/styles/evolution-arena/engine/index.js';
import { COLD_OPEN_SECONDS, TOTAL_SECONDS } from './shots/chronicle.js';

const { size } = await (await fetch('/@settings')).json();
const c1 = presetContext({ from: 0, to: COLD_OPEN_SECONDS, dur: COLD_OPEN_SECONDS, size });
const c2 = presetContext({ from: COLD_OPEN_SECONDS, to: TOTAL_SECONDS, dur: TOTAL_SECONDS - COLD_OPEN_SECONDS, size });

defineFilm({
  style: evolutionArena(),
  shots: [
    {
      id: 's01',
      from: 0,
      to: COLD_OPEN_SECONDS,
      module: './shots/s01.js',
      scene: 'cold-open',
      size: 'wide',
      angle: 'eye',
      camera: await usePreset('camera', 'hold-breathe', { push: 0.01 }, c1),
      light: await usePreset('light', 'day', {}, c1),
    },
    {
      id: 's02',
      from: COLD_OPEN_SECONDS,
      to: TOTAL_SECONDS,
      module: './shots/s02.js',
      scene: 'arena',
      size: 'wide',
      angle: 'eye',
      transition: await usePreset('transition', 'portal-zoom', { dur: 0.65, means: 'scale' }, c2),
      camera: await usePreset('camera', 'hold-breathe', { push: 0.006 }, c2),
      light: await usePreset('light', 'day', {}, c2),
    },
  ],
});
