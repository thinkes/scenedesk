// The stick-figure style (§6.4): a felt-tip pen on white paper. People are a circle and four lines; one accent
// colour carries the point; the film moves from one person to a crowd.
//
//   import { stickFigure } from '/@scenedesk/styles/stick-figure/engine/index.js';
//   defineFilm({ style: stickFigure(), shots: [ … ] });
//
// A sheet style (engine/runtime/sheet.js): the paper, the shot (or two, inside a transition), the light and the
// subtitles come from there; this style gives the marker, its marks, its transitions and its people. Options:
// { palette: { … } } overrides tokens.
import { sheetStyle } from '../../../engine/runtime/sheet.js';
import { bubble, crowd, figure, ground, icon } from './figure.js';
import { paintMark, paintStroke } from './marker.js';
import { composeTransition, transitionState } from './compose.js';

/**
 * @param {{ palette?: object }} [options]
 */
export function stickFigure(options = {}) {
  return sheetStyle(
    {
      slug: 'stick-figure',
      name: 'Stick-figure explainer',
      json: new URL('../style.json', import.meta.url),
      stroke: paintStroke,
      mark: paintMark,
      transition: { state: transitionState, compose: composeTransition },
      // the people and what sits beside them, on the kit under their own names
      helpers(kit) {
        kit.figure = (o) => figure(kit, o);
        kit.crowd = (o) => crowd(kit, o);
        kit.bubble = (o) => bubble(kit, o);
        kit.icon = (name, o) => icon(kit, name, o);
        kit.ground = (o) => ground(kit, o);
      },
    },
    options,
  );
}

// the style, for code that loads a style by its name (the gallery)
export default stickFigure;
