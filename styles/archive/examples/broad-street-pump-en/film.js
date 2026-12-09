// The Map That Stopped a Plague: eight shots looking straight down on an archive light table.
// Every camera move, light, atmosphere and transition comes from the library with its reason.
import { defineFilm } from '/@scenedesk/engine/runtime/film.js';
import { presetContext, usePreset } from '/@scenedesk/engine/runtime/library.js';
import { resolveAnchor } from '/@scenedesk/engine/runtime/anchors.js';
import { archive } from '/@scenedesk/styles/archive/engine/index.js';

const settings = await (await fetch('/@settings')).json();
const timeline = await (await fetch('./timeline.json')).json();
const size = settings.size;
const { w, h } = size;
const at = (anchor) => resolveAnchor(anchor, timeline);
const part = (from, to, subject = { x: w / 2, y: h / 2 }) => presetContext({ from, to, dur: at(to) - at(from), size, subject });
const use = (kind, id, params, ctx) => usePreset(kind, id, params, ctx);

const s01 = part('film.start', 'l02');
const s02 = part('l02', 'l03');
const s03 = part('l03', 'l04', { x: w * 0.52, y: h * 0.5 });
const s04 = part('l04', 'l05', { x: w * 0.5, y: h * 0.5 });
const s05 = part('l05', 'l07');
const s06 = part('l07', 'l08');
const s07 = part('l08', 'l10');
const s08 = part('l10', 'film.end');

defineFilm({
  style: archive(),
  shots: [
    {
      id: 's01', from: 'film.start', module: './shots/s01.js', scene: 'register', size: 'wide', angle: 'top',
      camera: await use('camera', 'establish-push', { push: 0.05, toward: 0.25, hold: 1.0 }, s01),
      light: await use('light', 'overcast', {}, s01),
      atmosphere: await use('atmosphere', 'dust-in-light', { density: 0.35 }, s01),
    },
    {
      id: 's02', from: 'l02', module: './shots/s02.js', scene: 'theories', size: 'medium', angle: 'top',
      camera: await use('camera', 'hold-breathe', { push: 0.015 }, s02),
      light: await use('light', 'overcast', {}, s02),
    },
    {
      id: 's03', from: 'l03', module: './shots/s03.js', scene: 'soho-map', size: 'wide', angle: 'top',
      camera: await use('camera', 'settle-on', { dx: 55, push: 0.04 }, s03),
      light: await use('light', 'focus-pool', { gain: 0.5, radius: 0.38, dim: -0.22 }, s03),
    },
    {
      id: 's04', from: 'l04', module: './shots/s04.js', scene: 'pump-loupe', size: 'close', angle: 'top',
      transition: await use('transition', 'loupe-zoom', { dur: 1.0, means: 'scale', why: 'into the loupe: the Broad Street pump at the centre of the Soho deaths' }, s04),
      camera: await use('camera', 'hold-breathe', { push: 0.012 }, s04),
      light: await use('light', 'focus-pool', { gain: 0.55, radius: 0.35, dim: -0.25 }, s04),
    },
    {
      id: 's05', from: 'l05', module: './shots/s05.js', scene: 'brewery', size: 'medium', angle: 'top',
      camera: [
        ...(await use('camera', 'settle-on', { dx: -55, push: 0.04 }, s05)),
        // then, from where settle-on landed, a breath further in while l06 counts the brewery's workers
        ...(await use('camera', 'hold-breathe', { push: 0.03 }, part('l06', 'l07'))).map((key) => ({
          ...key,
          push: 0.04 + key.push,
          ...(key.push > 0 ? { why: 'push in a little to read the count while it is spoken' } : {}),
        })),
      ],
      light: await use('light', 'day', {}, s05),
    },
    {
      id: 's06', from: 'l07', module: './shots/s06.js', scene: 'hampstead', size: 'medium', angle: 'top',
      camera: await use('camera', 'hold-breathe', { push: 0.015 }, s06),
      light: await use('light', 'focus-pool', { gain: 0.45, radius: 0.4, dim: -0.2 }, s06),
    },
    {
      id: 's07', from: 'l08', module: './shots/s07.js', scene: 'guardians', size: 'medium', angle: 'top',
      transition: await use('transition', 'light-dim', { dur: 1.2, means: 'chapter', why: 'evening of September 7, 1854: Snow presents his records to the parish board' }, s07),
      camera: await use('camera', 'scale-in', { push: 0.06 }, s07),
      light: await use('light', 'day', {}, s07),
    },
    {
      id: 's08', from: 'l10', module: './shots/s08.js', scene: 'proven', size: 'wide', angle: 'top',
      camera: await use('camera', 'reveal-pull', { push: 0.06 }, s08),
      light: await use('light', 'day', {}, s08),
    },
  ],
});
