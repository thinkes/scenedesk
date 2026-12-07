// How One Spark Becomes Motion: eight cutaway shots on drafting paper, from closed cylinder to four strokes,
// 2:1 timing gears, exploded view, 1-in-4 flywheel ratio, and reassembly.
import { defineFilm } from '/@scenedesk/engine/runtime/film.js';
import { presetContext, usePreset } from '/@scenedesk/engine/runtime/library.js';
import { resolveAnchor } from '/@scenedesk/engine/runtime/anchors.js';
import { cutaway } from '/@scenedesk/styles/cutaway/engine/index.js';

const settings = await (await fetch('/@settings')).json();
const timeline = await (await fetch('./timeline.json')).json();
const size = settings.size;
const { w, h } = size;
const at = (anchor) => resolveAnchor(anchor, timeline);
const part = (from, to, subject = { x: w / 2, y: h * 0.56 }) => presetContext({ from, to, dur: at(to) - at(from), size, subject });
const use = (kind, id, params, ctx) => usePreset(kind, id, params, ctx);

const s01 = part('film.start', 'l03', { x: w * 0.5, y: h * 0.58 });
const s02 = part('l03', 'l04');
const s03 = part('l04', 'l05');
const s04 = part('l05', 'l07');
const s05 = part('l07', 'l08', { x: w * 0.48, y: h * 0.52 });
const s06 = part('l08', 'l09');
const s07 = part('l09', 'l10');
const s08 = part('l10', 'film.end');

defineFilm({
  style: cutaway(),
  shots: [
    {
      id: 's01', from: 'film.start', module: './shots/s01.js', scene: 'cylinder', size: 'wide', angle: 'high',
      camera: await use('camera', 'establish-push', { push: 0.05, toward: 0.25, hold: 1.0 }, s01),
      light: await use('light', 'day', {}, s01),
    },
    {
      id: 's02', from: 'l03', module: './shots/s02.js', scene: 'intake', size: 'medium', angle: 'high',
      transition: await use('transition', 'split', { dur: 1.0, means: 'place', why: 'the casing splits open onto the first stroke inside the cylinder' }, s02),
      camera: await use('camera', 'hold-breathe', { push: 0.015 }, s02),
      light: await use('light', 'day', {}, s02),
    },
    {
      id: 's03', from: 'l04', module: './shots/s03.js', scene: 'compress', size: 'medium', angle: 'high',
      camera: await use('camera', 'settle-on', { dx: 50, push: 0.04 }, s03),
      light: await use('light', 'day', {}, s03),
    },
    {
      id: 's04', from: 'l05', module: './shots/s04.js', scene: 'power', size: 'medium', angle: 'high',
      camera: await use('camera', 'hold-breathe', { push: 0.015 }, s04),
      light: await use('light', 'focus-pool', { gain: 0.45, radius: 0.42, dim: -0.18 }, s04),
    },
    {
      id: 's05', from: 'l07', module: './shots/s05.js', scene: 'timing', size: 'close', angle: 'high',
      transition: await use('transition', 'detail-view', { dur: 1.0, means: 'scale', at: [0.5, 0.55], why: 'enlarging the timing gear pair that runs the valves at half speed' }, s05),
      camera: await use('camera', 'scale-in', { push: 0.06 }, s05),
      light: await use('light', 'day', {}, s05),
    },
    {
      id: 's06', from: 'l08', module: './shots/s06.js', scene: 'exploded', size: 'wide', angle: 'high',
      camera: await use('camera', 'hold-breathe', { push: 0.015 }, s06),
      light: await use('light', 'day', {}, s06),
    },
    {
      id: 's07', from: 'l09', module: './shots/s07.js', scene: 'ratio', size: 'medium', angle: 'high',
      camera: await use('camera', 'settle-on', { dx: -50, push: 0.04 }, s07),
      light: await use('light', 'day', {}, s07),
    },
    {
      id: 's08', from: 'l10', module: './shots/s08.js', scene: 'assembled', size: 'wide', angle: 'high',
      camera: await use('camera', 'reveal-pull', { push: 0.06 }, s08),
      light: await use('light', 'day', {}, s08),
    },
  ],
});
