// What Happens Under a Forest Floor: seven shots in coloured pencil, sinking from the canopy into soil, trade and cell.
// Every camera move, light, atmosphere and transition comes from the library with its reason.
import { defineFilm } from '/@scenedesk/engine/runtime/film.js';
import { presetContext, usePreset } from '/@scenedesk/engine/runtime/library.js';
import { resolveAnchor } from '/@scenedesk/engine/runtime/anchors.js';
import { colouredPencil } from '/@scenedesk/styles/coloured-pencil/engine/index.js';

const settings = await (await fetch('/@settings')).json();
const timeline = await (await fetch('./timeline.json')).json();
const size = settings.size;
const { w, h } = size;
const at = (anchor) => resolveAnchor(anchor, timeline);
const part = (from, to, subject = { x: w / 2, y: h * 0.55 }) => presetContext({ from, to, dur: at(to) - at(from), size, subject });
const use = (kind, id, params, ctx) => usePreset(kind, id, params, ctx);

const s01 = part('film.start', 'l03', { x: w * 0.62, y: h * 0.6 });
const s02 = part('l03', 'l05', { x: w * 0.45, y: h * 0.5 });
const s03 = part('l05', 'l06');
const s04 = part('l06', 'l07');
const s05 = part('l07', 'l08');
const s06 = part('l08', 'l09', { x: w * 0.5, y: h * 0.5 });
const s07 = part('l09', 'film.end', { x: w * 0.5, y: h * 0.55 });

defineFilm({
  style: colouredPencil(),
  shots: [
    {
      id: 's01', from: 'film.start', module: './shots/s01.js', scene: 'canopy', size: 'wide', angle: 'eye',
      camera: await use('camera', 'establish-push', { push: 0.05, toward: 0.25, hold: 1.0 }, s01),
      light: await use('light', 'day', {}, s01),
      atmosphere: await use('atmosphere', 'falling-petals', {}, s01),
    },
    {
      id: 's02', from: 'l03', module: './shots/s02.js', scene: 'strata', size: 'wide', angle: 'eye',
      transition: await use('transition', 'sink-through', { dur: 1.2, means: 'place', why: 'sinking beneath the forest floor into the hidden layers of soil and roots' }, s02),
      camera: await use('camera', 'sink', { dy: 90 }, s02),
      light: await use('light', 'day', {}, s02),
    },
    {
      id: 's03', from: 'l05', module: './shots/s03.js', scene: 'proportion', size: 'medium', angle: 'eye',
      camera: await use('camera', 'hold-breathe', { push: 0.015 }, s03),
      light: await use('light', 'day', {}, s03),
    },
    {
      id: 's04', from: 'l06', module: './shots/s04.js', scene: 'trade', size: 'medium', angle: 'eye',
      transition: await use('transition', 'colour-wash', { dur: 1.1, means: 'chapter', why: 'into the underground trade: sugars going down and water coming up' }, s04),
      camera: await use('camera', 'settle-on', { dx: 50, push: 0.04 }, s04),
      light: await use('light', 'day', {}, s04),
    },
    {
      id: 's05', from: 'l07', module: './shots/s05.js', scene: 'birch-fir', size: 'wide', angle: 'eye',
      camera: await use('camera', 'hold-breathe', { push: 0.015 }, s05),
      light: await use('light', 'overcast', {}, s05),
    },
    {
      id: 's06', from: 'l08', module: './shots/s06.js', scene: 'cell', size: 'close', angle: 'eye',
      camera: await use('camera', 'scale-in', { push: 0.06 }, s06),
      light: await use('light', 'focus-pool', { gain: 0.45, radius: 0.42, dim: -0.18 }, s06),
    },
    {
      id: 's07', from: 'l09', module: './shots/s07.js', scene: 'living-web', size: 'wide', angle: 'eye',
      camera: await use('camera', 'reveal-pull', { push: 0.06 }, s07),
      light: await use('light', 'dawn', {}, s07),
      atmosphere: await use('atmosphere', 'rain', {}, s07),
    },
  ],
});
