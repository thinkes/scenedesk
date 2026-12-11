// The Ticket You Already Paid For: ten shots on the narration (TREATMENT.md, "Film language"). Every camera move,
// light change and transition comes from the library or gives its own reason.
import { defineFilm } from '/@scenedesk/engine/runtime/film.js';
import { presetContext, usePreset } from '/@scenedesk/engine/runtime/library.js';
import { resolveAnchor } from '/@scenedesk/engine/runtime/anchors.js';
import { stickFigure } from '/@scenedesk/styles/stick-figure/engine/index.js';

const settings = await (await fetch('/@settings')).json();
const timeline = await (await fetch('./timeline.json')).json();
const size = settings.size;
const { w, h } = size;
const at = (anchor) => resolveAnchor(anchor, timeline);

/** The context a preset is applied in, for the part of a shot from one anchor to another. */
const part = (from, to, subject = { x: w / 2, y: h * 0.7 }) => presetContext({ from, to, dur: at(to) - at(from), size, subject });
const use = (kind, id, params, ctx) => usePreset(kind, id, params, ctx);

const s01 = part('film.start', 'l02', { x: w * 0.35, y: h * 0.7 });
const s02 = part('l02', 'l04');
const s03 = part('l04', 'l05', { x: w * 0.65, y: h * 0.5 });
const s04 = part('l05', 'l06');
const s05 = part('l06', 'l07');
const s06 = part('l07', 'l08');
const s07 = part('l08', 'l10@fifteen');
// s08 cuts in when the fifteen dollars are named: until then the question of s07 is still the picture
const s08 = part('l10@fifteen', 'l11');
const s09 = part('l11', 'l12', { x: w * 0.4, y: h * 0.7 });
const s10 = part('l12', 'film.end', { x: w * 0.5, y: h * 0.8 });

defineFilm({
  style: stickFigure(),
  shots: [
    {
      id: 's01', from: 'film.start', module: './shots/s01.js', scene: 'cinema', size: 'wide', angle: 'eye',
      camera: await use('camera', 'establish-push', { push: 0.06, toward: 0.3, hold: 1.0 }, s01),
      light: await use('light', 'day', {}, s01),
    },
    {
      id: 's02', from: 'l02', module: './shots/s02.js', scene: 'cinema', size: 'medium', angle: 'eye',
      camera: await use('camera', 'hold-breathe', { push: 0.015 }, s02),
    },
    {
      id: 's03', from: 'l04', module: './shots/s03.js', scene: 'bill', size: 'medium', angle: 'eye',
      camera: await use('camera', 'settle-on', { dx: 80, push: 0.04 }, s03),
    },
    {
      id: 's04', from: 'l05', module: './shots/s04.js', scene: 'idea', size: 'medium', angle: 'eye',
      transition: await use('transition', 'wipe-quick', { dur: 0.8, means: 'chapter', why: 'the story ends and the idea begins: a new chapter, so the edge of the page turns' }, s04),
      camera: await use('camera', 'hold-breathe', { push: 0.015 }, s04),
    },
    {
      id: 's05', from: 'l06', module: './shots/s05.js', scene: 'chart', size: 'wide', angle: 'high',
      camera: await use('camera', 'scale-out', { push: 0.1 }, s05),
    },
    {
      id: 's06', from: 'l07', module: './shots/s06.js', scene: 'loop', size: 'wide', angle: 'top',
      camera: await use('camera', 'hold-breathe', { push: 0.012 }, s06),
    },
    {
      id: 's07', from: 'l08', module: './shots/s07.js', scene: 'question', size: 'medium', angle: 'eye',
      camera: await use('camera', 'settle-on', { dx: -80, push: 0.04 }, s07),
    },
    {
      id: 's08', from: 'l10@fifteen', module: './shots/s08.js', scene: 'price', size: 'wide', angle: 'eye',
      camera: await use('camera', 'hold-breathe', { push: 0.012 }, s08),
    },
    {
      id: 's09', from: 'l11', module: './shots/s09.js', scene: 'road', size: 'wide', angle: 'eye',
      transition: await use('transition', 'iris-time', { dur: 1.0, means: 'time', why: 'she steps out and it is evening: the two hours she kept are hers again' }, s09),
      camera: await use('camera', 'follow', { dx: 200, dy: 0 }, s09),
      light: await use('light', 'dusk', {}, s09),
    },
    {
      id: 's10', from: 'l12', module: './shots/s10.js', scene: 'road', size: 'wide', angle: 'high',
      camera: await use('camera', 'return', { x: 0, y: 0, push: 0, away: 120 }, s10),
      light: await use('light', 'dusk', {}, s10),
    },
  ],
});
