import { defineFilm } from '/@scenedesk/engine/runtime/film.js';
import { presetContext, usePreset } from '/@scenedesk/engine/runtime/library.js';
import { kineticType } from '/@scenedesk/styles/kinetic-type/engine/index.js';

const settings = await (await fetch('/@settings')).json();
const size = settings.size;
const part = (from, to, dur) => presetContext({ from, to, dur, size, subject: { x: size.w / 2, y: size.h / 2 } });

defineFilm({
  style: kineticType(),
  shots: [
    {
      id: 's01', from: 'film.start', module: './shots/s01.js', scene: 'hook', size: 'close', angle: 'eye',
      camera: await usePreset('camera', 'hold-breathe', { push: 0.025 }, part('film.start', 'beat.9', 3.81)),
    },
    {
      id: 's02', from: 'beat.9', module: './shots/s02.js', scene: 'pain', size: 'close', angle: 'eye',
      transition: await usePreset('transition', 'snap-wipe', { dur: 0.28, means: 'contrast', why: 'accent wipe snaps from the hook into what you never have to drag again' }, part('beat.9', 'beat.17', 3.81)),
      camera: await usePreset('camera', 'hold-breathe', { push: 0.025 }, part('beat.9', 'beat.17', 3.81)),
    },
    {
      id: 's03', from: 'beat.17', module: './shots/s03.js', scene: 'proof', size: 'medium', angle: 'eye',
      transition: await usePreset('transition', 'band-split', { dur: 0.34, means: 'chapter', why: 'split the board open to reveal live capability counters' }, part('beat.17', 'beat.25', 3.81)),
      camera: await usePreset('camera', 'establish-push', { push: 0.04, toward: 0.1, hold: 0.3 }, part('beat.17', 'beat.25', 3.81)),
    },
    {
      id: 's04', from: 'beat.25', module: './shots/s04.js', scene: 'pause', size: 'wide', angle: 'eye',
      camera: await usePreset('camera', 'hold-breathe', { push: 0.008 }, part('beat.25', 'beat.31', 2.86)),
    },
    {
      id: 's05', from: 'beat.31', module: './shots/s05.js', scene: 'montage', size: 'close', angle: 'eye',
      camera: await usePreset('camera', 'snap-zoom', { push: 0.08, at: 0.1, snapDur: 0.22, why: 'punch straight in as the bass drops back into rapid genre hits' }, part('beat.31', 'beat.39', 3.81)),
    },
    {
      id: 's06', from: 'beat.39', module: './shots/s06.js', scene: 'lockup', size: 'medium', angle: 'eye',
      transition: await usePreset('transition', 'snap-wipe', { dur: 0.32, means: 'chapter', why: 'clean decisive wipe into the hero brand lockup' }, part('beat.39', 'film.end', 4.76)),
      camera: await usePreset('camera', 'hold-breathe', { push: 0.015 }, part('beat.39', 'film.end', 4.76)),
    },
  ],
});
