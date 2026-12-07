// The Old Man Lost His Horse: twelve shots on the narration (TREATMENT.md, "Film language"). Every camera move,
// light change, weather and transition comes from the library or gives its own reason.
import { defineFilm } from '/@scenedesk/engine/runtime/film.js';
import { presetContext, usePreset } from '/@scenedesk/engine/runtime/library.js';
import { inkWash } from '/@scenedesk/styles/ink-wash/engine/index.js';
import { at, useTimeline } from './shots/land.js';

const settings = await (await fetch('/@settings')).json();
const timeline = await (await fetch('./timeline.json')).json();
useTimeline(timeline);
const size = settings.size;
const { w, h } = size;

/** The context a preset is applied in, for the part of a shot from one anchor to another. */
const part = (from, to, subject = { x: w / 2, y: h * 0.7 }) => presetContext({ from, to, dur: at(to) - at(from), size, subject });
const use = (kind, id, params, ctx) => usePreset(kind, id, params, ctx);
/** A preset's weather with its own reason (and depth) for this film. */
const weather = async (id, params, ctx, why, layers) => {
  const list = await use('atmosphere', id, params, ctx);
  for (const a of list) {
    a.keys[0].why = why;
    if (layers) a.layers = layers;
  }
  return list;
};

const s01 = part('film.start', 'l02', { x: w * 0.3, y: h * 0.78 });
const s02 = part('l02', 'l03.end+0.4');
const s03 = part('l03.end+0.4', 'l05', { x: w * 0.6, y: h * 0.8 });
const s04 = part('l05', 'l07');
const s05 = part('l07', 'l09', { x: w * 0.5, y: h * 0.75 });
const s06 = part('l09', 'l10.end+0.4');
const s07 = part('l10.end+0.4', 'l13');
const s08 = part('l13', 'l14');
const s09 = part('l14', 'l14.end', { x: w * 0.42, y: h * 0.62 });
const s10 = part('l14.end', 'l15');
const s11 = part('l15', 'l16+0.8');
const s12 = part('l16+0.8', 'film.end', { x: w * 0.3, y: h * 0.78 });

defineFilm({
  style: inkWash(),
  shots: [
    {
      id: 's01', from: 'film.start', module: './shots/s01.js', scene: 'frontier', size: 'wide', angle: 'eye',
      camera: await use('camera', 'establish-push', { push: 0.07, toward: 0.35, hold: 1.2 }, s01),
      light: await use('light', 'dusk', {}, s01),
      atmosphere: await weather('mist-drift', { density: 0.45, wind: 10 }, s01, 'autumn mist on the frontier: the year is ending, and so is something else'),
    },
    {
      id: 's02', from: 'l02', module: './shots/s02.js', scene: 'verdict', size: 'medium', angle: 'eye',
      camera: await use('camera', 'hold-breathe', { push: 0.012 }, s02),
      light: await use('light', 'day', {}, s02),
    },
    {
      id: 's03', from: 'l03.end+0.4', module: './shots/s03.js', scene: 'return', size: 'wide', angle: 'eye',
      transition: await use('transition', 'ink-bloom-slow', { dur: 1.8, means: 'time', why: 'months pass: winter goes by off screen' }, s03),
      camera: await use('camera', 'follow', { dx: -220, dy: 0 }, s03),
      light: await use('light', 'dawn', { rise: true }, s03),
      atmosphere: await weather('falling-petals', { item: 'petal', density: 0.4, wind: -20 }, s03, 'spring petals: months have passed, and something comes back'),
    },
    {
      id: 's04', from: 'l05', module: './shots/s04.js', scene: 'yard', size: 'medium', angle: 'eye',
      camera: [
        { at: 'l05', x: -60, push: 0, why: 'the neighbours crowd round the new horse' },
        { at: 'l06', x: -60, push: 0 },
        { at: 'l06+2.6', x: 220, push: 0.05, ease: 'sine', why: 'the eye finds the old man, apart, as he answers' },
      ],
      light: await use('light', 'day', {}, s04),
    },
    {
      id: 's05', from: 'l07', module: './shots/s05.js', scene: 'steppe', size: 'wide', angle: 'low',
      camera: [
        { at: 'l07', x: -240, why: 'with the rider as he sets off' },
        { at: 'l08@threw', x: 120, ease: 'linear', follow: true, why: 'keep pace with the galloping horse' },
        { at: 'l08@threw+0.6', x: 160, ease: 'out', why: 'the horse stops; so does the camera' },
      ],
      time: [
        { at: 'l07', rate: 1 },
        { at: 'l08@broke', rate: 1 },
        { at: 'l08@broke+0.3', rate: 0, ease: 'out', why: 'freeze on the fall: this is the turn' },
        { at: 'l08.end+0.5', rate: 0 },
        { at: 'l08.end+0.9', rate: 1, why: 'and the story goes on' },
      ],
      light: [
        ...(await use('light', 'day', {}, s05)),
        { at: 'l08@broke', exposure: 0, vignette: 0, why: 'daylight on the ride' },
        { at: 'l08@broke+0.3', exposure: -0.25, vignette: 0.25, ease: 'out', why: 'dim the frozen picture while we point' },
        { at: 'l08.end+0.5', exposure: -0.25, vignette: 0.25 },
        { at: 'l08.end+0.9', exposure: 0, vignette: 0, why: 'back to the day' },
      ],
      atmosphere: await weather('dust-in-light', { density: 0.35 }, s05, 'summer dust kicked up by the gallop'),
    },
    {
      id: 's06', from: 'l09', module: './shots/s06.js', scene: 'verdict', size: 'medium', angle: 'eye',
      camera: await use('camera', 'hold-breathe', { push: 0.012 }, s06),
      light: await use('light', 'overcast', {}, s06),
    },
    {
      id: 's07', from: 'l10.end+0.4', module: './shots/s07.js', scene: 'war', size: 'wide', angle: 'high',
      transition: await use('transition', 'brush-sweep', { dur: 0.9, means: 'chapter', why: 'war comes: the story stops being about luck' }, s07),
      camera: await use('camera', 'scroll-stations', { stations: [260, -260], hold: 1.6 }, s07),
      light: await use('light', 'dusk', {}, s07),
    },
    {
      id: 's08', from: 'l13', module: './shots/s08.js', scene: 'count', size: 'detail', angle: 'eye',
      light: [{ at: 'l13', warmth: -0.1, exposure: 0, relief: 0.3, why: 'plain paper: only the count' }],
    },
    {
      id: 's09', from: 'l14', module: './shots/s09.js', scene: 'home', size: 'medium', angle: 'eye',
      camera: await use('camera', 'settle-on', { dx: -80, push: 0.05 }, s09),
      light: await use('light', 'night-lamp', { gain: 1, radius: 0.36 }, s09),
      atmosphere: await weather('snowfall', { density: 0.6, wind: 20 }, s09, 'winter: the year of the war, and they are alive in it'),
    },
    {
      id: 's10', from: 'l14.end', module: './shots/s10.js', scene: 'pillow', size: 'wide', angle: 'eye',
      camera: await use('camera', 'hold-breathe', { push: 0.01 }, s10),
      light: await use('light', 'overcast', {}, s10),
      atmosphere: await weather('snowfall', { density: 0.75, wind: 30 }, s10, 'snow on an empty road: a breath for the ones who did not come home'),
    },
    {
      id: 's11', from: 'l15', module: './shots/s11.js', scene: 'chain', size: 'detail', angle: 'eye',
      light: [{ at: 'l15', warmth: 0, exposure: 0, relief: 0.3, why: 'plain paper: the chain of events' }],
    },
    {
      id: 's12', from: 'l16+0.8', module: './shots/s12.js', scene: 'frontier', size: 'wide', angle: 'eye',
      transition: await use('transition', 'mist-dissolve', { dur: 1.6, means: 'time', why: 'peace returns, and two thousand years go by' }, s12),
      camera: await use('camera', 'return', { x: 0, y: 0, push: 0, away: 120 }, s12),
      light: await use('light', 'dawn', { rise: true }, s12),
      atmosphere: await weather('falling-petals', { item: 'petal', density: 0.3, wind: 15 }, s12, 'spring again: the story has come round'),
    },
  ],
});
