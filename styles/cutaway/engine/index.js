// The line-art cutaway style (§6.4): how machines, devices and structures work. Clean technical line art on
// drafting paper: an object turned to a three-quarter view, opened by a cutaway or pulled apart into an exploded
// view, its parts named by numbered callouts, one coloured flow (air, fuel, water, current) traced through it.
//
//   import { cutaway } from '/@scenedesk/styles/cutaway/engine/index.js';
//   defineFilm({ style: cutaway(), shots: [ … ] });
//
// A sheet style (engine/runtime/sheet.js): the drafting grid is laid per camera, so it stays on the paper under
// any pan or push. Options: { palette: { … } } overrides tokens.
import { sheetStyle } from '../../../engine/runtime/sheet.js';
import { composeTransition, transitionState } from './compose.js';
import { drawSheet, makeSheet, paintMark, paintStroke } from './draft.js';
import { callout, detail, dimension, flow, machine, spring, titleBlock } from './machine.js';

/**
 * @param {{ palette?: object }} [options]
 */
export function cutaway(options = {}) {
  return sheetStyle(
    {
      slug: 'cutaway',
      name: 'Line-art cutaway',
      json: new URL('../style.json', import.meta.url),
      paper: { make: makeSheet, draw: drawSheet },
      stroke: paintStroke,
      mark: paintMark,
      transition: { state: transitionState, compose: composeTransition },
      helpers(kit) {
        kit.machine = (o) => machine(kit, o);
        kit.callout = (o) => callout(kit, o);
        kit.dimension = (o) => dimension(kit, o);
        kit.flow = (o) => flow(kit, o);
        kit.detail = (o) => detail(kit, o);
        kit.spring = (o) => spring(kit, o);
        kit.titleBlock = (o) => titleBlock(kit, o);
      },
    },
    options,
  );
}

// the style, for code that loads a style by its name (the gallery)
export default cutaway;
