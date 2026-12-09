// Starter 3-act data-chronicle film: contrast hook -> data-wipe -> bar chart race -> data-wipe -> bump chart recap.
// Uses a locked razor-sharp tripod (no sub-pixel camera zoom) so fine data bars and tabular numerals stay crystal clear.
import { defineFilm } from '/@scenedesk/engine/runtime/film.js';
import { presetContext, usePreset } from '/@scenedesk/engine/runtime/library.js';
import { dataChronicle } from '/@scenedesk/styles/data-chronicle/engine/index.js';

const { size } = await (await fetch('/@settings')).json();
const c1 = presetContext({ from: 'film.start', to: 3.2, dur: 3.2, size });
const c2 = presetContext({ from: 3.2, to: 18.0, dur: 14.8, size });
const c3 = presetContext({ from: 18.0, to: 'film.end', dur: 6.0, size });

defineFilm({
  style: dataChronicle(),
  shots: [
    {
      id: 's01',
      from: 'film.start',
      to: 3.2,
      module: './shots/s01.js',
      scene: 'hook',
      size: 'wide',
      angle: 'eye',
      light: await usePreset('light', 'day', {}, c1),
    },
    {
      id: 's02',
      from: 3.2,
      to: 18.0,
      module: './shots/s02.js',
      scene: 'race',
      size: 'wide',
      angle: 'eye',
      transition: await usePreset('transition', 'data-wipe', { means: 'chapter' }, c2),
      light: await usePreset('light', 'day', {}, c2),
    },
    {
      id: 's03',
      from: 18.0,
      to: 'film.end',
      module: './shots/s03.js',
      scene: 'recap',
      size: 'wide',
      angle: 'eye',
      transition: await usePreset('transition', 'data-wipe', { means: 'scale' }, c3),
      light: await usePreset('light', 'day', {}, c3),
    },
  ],
});
