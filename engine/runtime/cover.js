// The cover (§6.13): one still per format, drawn with the style's kit like any shot. A film's cover.js does
//
//   import { defineCover } from '/@scenedesk/engine/runtime/cover.js';
//   import { inkWash } from '/@scenedesk/styles/ink-wash/engine/index.js';
//   defineCover({ style: inkWash(), draw(kit, f) { … }, light? });
//
// f.preset names the format being drawn ('16:9', '9:16', '1:1') and kit.size / kit.safe give its frame and safe
// area, so one draw lays itself out for every format. Words are drawn by code, as everywhere.
import { defineFilm } from './film.js';

export function defineCover({ style, draw, light, camera }) {
  if (typeof draw !== 'function') throw new Error('defineCover needs draw(kit, f)');
  return defineFilm({
    style,
    shots: [{ id: 'cover', from: 0, module: { draw: (f) => draw(f.kit, f) }, scene: 'cover', size: 'wide', angle: 'eye', light, camera }],
    timeline: { version: 1, duration: 1, lines: [], chapters: [], marks: [] },
    subtitles: [],
  });
}
