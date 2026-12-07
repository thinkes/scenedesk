// A preview film: one library item at work on its style's gallery art (styles/<style>/gallery.js, copied in as
// shots/scene.js), for `scenedesk library preview` and the gallery. preview.json names the item and the style; the
// item is applied with its defaults through usePreset(), the same way a film's film.js applies it.
//   transition   the scene a transition leaves (a), then the transition into the scene it arrives at (b)
//   camera       the move over the long view and its subject
//   light, atmosphere   the long view under it
//   recipe       the recipe's shots in order, each with its own camera, light, time and marks
import { defineFilm } from '/@scenedesk/engine/runtime/film.js';
import { presetContext, usePreset } from '/@scenedesk/engine/runtime/library.js';
import { SUBJECT } from './shots/scene.js';

const preview = await (await fetch('./preview.json')).json();
const engine = await import(`/@scenedesk/styles/${preview.style ?? 'ink-wash'}/engine/index.js`);
const timeline = await (await fetch('./timeline.json')).json();
const settings = await (await fetch('/@settings')).json();
const size = settings.size;
const LEN = preview.seconds;
const subject = { x: size.w * SUBJECT.x, y: size.h * (SUBJECT.y - 0.12) };
const ctx = (from, to) => presetContext({ from, to, dur: to - from, size, subject });
const scene = (name, extra = {}) => `./shots/scene.js?${new URLSearchParams({ scene: name, ...extra })}`;
const use = (from, to) => usePreset(preview.kind, preview.id, preview.params ?? {}, ctx(from, to));

let shots;
let duration = LEN;
if (preview.kind === 'transition') {
  // the second shot starts at 40 %, so the transition has room to run before the clip ends
  const cut = Math.round(LEN * 0.4 * 100) / 100;
  const transition = await use(cut, LEN);
  // and the clip runs long enough for the whole transition, with a moment after it
  duration = Math.max(LEN, Math.round((cut + (transition?.dur ?? 0) + 0.6) * 100) / 100);
  shots = [
    { id: 'a', from: 0, module: scene('a'), scene: 'a', size: 'wide', angle: 'eye' },
    { id: 'b', from: cut, module: scene('b'), scene: 'b', size: 'wide', angle: 'eye', ...(transition ? { transition } : {}) },
  ];
} else if (preview.kind === 'recipe') {
  const recipe = await use(0, LEN);
  const parts = recipe.shots ?? [];
  const even = LEN / Math.max(1, parts.length);
  let t = 0;
  shots = parts.map((part, i) => {
    const from = Math.round(t * 1000) / 1000;
    const seconds = part.seconds ?? even;
    t += seconds;
    const extra = { size: part.size ?? 'wide', from: String(from), to: String(Math.round(t * 1000) / 1000) };
    if (part.part) extra.part = part.part;
    if (part.marks) extra.marks = part.marks.join(',');
    if (part.mark) extra.mark = part.mark;
    if (part.text?.text) extra.title = part.text.text;
    if (part.technique) extra.technique = part.technique;
    if (part.techniqueParams) for (const [key, value] of Object.entries(part.techniqueParams)) extra[key] = String(value);
    if (part.screenSide) extra.side = part.screenSide;
    const shot = { id: part.part ?? `p${i + 1}`, from, module: scene('scroll', extra), scene: `${preview.id}-${i + 1}`, size: part.size ?? 'wide', angle: part.angle ?? 'eye' };
    for (const key of ['camera', 'light', 'atmosphere', 'time']) if (part[key]) shot[key] = part[key];
    if (part.transition && i > 0) shot.transition = part.transition;
    return shot;
  });
  duration = Math.max(LEN, Math.round(t * 1000) / 1000);
} else {
  const value = await use(0, LEN);
  shots = [{ id: 'shot', from: 0, module: scene('scroll'), scene: 'scroll', size: 'wide', angle: 'eye', [preview.kind]: value }];
}

defineFilm({ style: engine.default(), shots, timeline: { ...timeline, duration } });
