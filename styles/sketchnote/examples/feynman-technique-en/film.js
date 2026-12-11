// How to Know If You Actually Understand Something: eight shots on one dot-grid notebook page.
// Every camera move, light and transition comes from the library with its reason.
import { defineFilm } from '/@scenedesk/engine/runtime/film.js';
import { presetContext, usePreset } from '/@scenedesk/engine/runtime/library.js';
import { resolveAnchor } from '/@scenedesk/engine/runtime/anchors.js';
import { sketchnote } from '/@scenedesk/styles/sketchnote/engine/index.js';

const settings = await (await fetch('/@settings')).json();
const timeline = await (await fetch('./timeline.json')).json();
const size = settings.size;
const { w, h } = size;
const at = (anchor) => resolveAnchor(anchor, timeline);
const part = (from, to, subject = { x: w / 2, y: h * 0.52 }) => presetContext({ from, to, dur: at(to) - at(from), size, subject });
const use = (kind, id, params, ctx) => usePreset(kind, id, params, ctx);

const s01 = part('film.start', 'l02', { x: w * 0.5, y: h * 0.48 });
const s02 = part('l02', 'l03');
const s03 = part('l03', 'l04', { x: w * 0.55, y: h * 0.5 });
const s04 = part('l04', 'l06', { x: w * 0.5, y: h * 0.5 });
const s05 = part('l06', 'l07', { x: w * 0.5, y: h * 0.5 });
const s06 = part('l07', 'l08');
const s07 = part('l08', 'l09', { x: w * 0.5, y: h * 0.5 });
const s08 = part('l09', 'film.end', { x: w * 0.5, y: h * 0.5 });

defineFilm({
  style: sketchnote(),
  shots: [
    {
      id: 's01', from: 'film.start', module: './shots/s01.js', scene: 'bird', size: 'wide', angle: 'eye',
      camera: await use('camera', 'establish-push', { push: 0.05, toward: 0.25, hold: 1.0 }, s01),
      light: await use('light', 'day', {}, s01),
    },
    {
      id: 's02', from: 'l02', module: './shots/s02.js', scene: 'compare', size: 'medium', angle: 'eye',
      camera: await use('camera', 'hold-breathe', { push: 0.015 }, s02),
    },
    {
      id: 's03', from: 'l03', module: './shots/s03.js', scene: 'highlight', size: 'medium', angle: 'eye',
      camera: await use('camera', 'settle-on', { dx: 55, push: 0.04 }, s03),
    },
    {
      id: 's04', from: 'l04', module: './shots/s04.js', scene: 'step1', size: 'medium', angle: 'eye',
      transition: await use('transition', 'highlight-wipe', { dur: 0.85, means: 'chapter', why: 'the illusion ends and the four-step test begins' }, s04),
      camera: await use('camera', 'hold-breathe', { push: 0.015 }, s04),
    },
    {
      id: 's05', from: 'l06', module: './shots/s05.js', scene: 'gaps', size: 'medium', angle: 'eye',
      camera: await use('camera', 'settle-on', { dx: -55, push: 0.04 }, s05),
    },
    {
      id: 's06', from: 'l07', module: './shots/s06.js', scene: 'loop', size: 'wide', angle: 'top',
      camera: await use('camera', 'hold-breathe', { push: 0.015 }, s06),
    },
    {
      id: 's07', from: 'l08', module: './shots/s07.js', scene: 'simplify', size: 'medium', angle: 'eye',
      camera: await use('camera', 'scale-in', { push: 0.06 }, s07),
    },
    {
      id: 's08', from: 'l09', module: './shots/s08.js', scene: 'summary', size: 'wide', angle: 'eye',
      transition: await use('transition', 'pan-along', { dur: 0.85, means: 'place', dir: 'right', why: 'across the notebook sheet to reveal the full one-page summary' }, s08),
      camera: await use('camera', 'summary-pull', { amount: 0.62, x: 0, y: h * 0.14, delay: 0.8, move: 2.8 }, s08),
      light: await use('light', 'day', {}, s08),
    },
  ],
});
