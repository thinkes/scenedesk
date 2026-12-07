// The sketchnote style (§6.4): a fineliner on dot-grid paper, for books, ideas and methods. The camera follows
// the pen across one page; boxes, arrows, icons and lettering grow stroke by stroke; grey marker shadows lift the
// boxes, a yellow highlighter marks what matters, one accent colour carries the point; a film ends on the whole
// page, its summary.
//
//   import { sketchnote } from '/@scenedesk/styles/sketchnote/engine/index.js';
//   defineFilm({ style: sketchnote(), shots: [ … ] });
//
// A sheet style (engine/runtime/sheet.js): the page is drawn as patterns that move with the camera, so the grid
// stays on the paper under any pan or pull-out. Options: { palette: { … } } overrides tokens.
import { sheetStyle } from '../../../engine/runtime/sheet.js';
import { composeTransition, drawPage, makePage, transitionState } from './compose.js';
import { banner, box, bullets, connect, divider, icon, number, person } from './parts.js';
import { paintMark, paintStroke, paintText } from './pen.js';

/**
 * @param {{ palette?: object }} [options]
 */
export function sketchnote(options = {}) {
  return sheetStyle(
    {
      slug: 'sketchnote',
      name: 'Sketchnote',
      json: new URL('../style.json', import.meta.url),
      paper: { make: makePage, draw: drawPage },
      stroke: paintStroke,
      mark: paintMark,
      text: paintText,
      transition: { state: transitionState, compose: composeTransition },
      air: undefined,
      helpers(kit) {
        kit.box = (o) => box(kit, o);
        kit.banner = (o) => banner(kit, o);
        kit.bullets = (o) => bullets(kit, o);
        kit.number = (o) => number(kit, o);
        kit.connect = (o) => connect(kit, o);
        kit.divider = (o) => divider(kit, o);
        kit.person = (o) => person(kit, o);
        kit.icon = (name, o) => icon(kit, name, o);
      },
    },
    options,
  );
}

// the style, for code that loads a style by its name (the gallery)
export default sketchnote;
