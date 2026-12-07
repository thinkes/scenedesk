// The coloured-pencil style (§6.4): nature, life, the body and the Earth. A graphite outline first, then colour
// laid in hatching as the narration names each thing; worlds cut open (the ground, the sea, the body, a cell) and a
// camera that sinks through their layers. The paper's tooth gives every mark its grain.
//
//   import { colouredPencil } from '/@scenedesk/styles/coloured-pencil/engine/index.js';
//   defineFilm({ style: colouredPencil(), shots: [ … ] });
//
// A sheet style (engine/runtime/sheet.js): after a shot is drawn, the paper's valleys take pigment out of it, the
// grain staying put on the paper under any camera move. Options: { palette: { … } } overrides tokens.
import { paintAir, sheetStyle } from '../../../engine/runtime/sheet.js';
import { composeTransition, transitionState } from './compose.js';
import { cell, cloud, colour, cycle, leafShape, note, plant, stipple, strata, sun, water } from './nature.js';
import { drawPaper, makePaper, toothMask } from './paper.js';
import { paintMark, paintStroke } from './pencil.js';

/**
 * @param {{ palette?: object }} [options]
 */
export function colouredPencil(options = {}) {
  return sheetStyle(
    {
      slug: 'coloured-pencil',
      name: 'Coloured pencil',
      json: new URL('../style.json', import.meta.url),
      paper: { make: makePaper, draw: drawPaper },
      stroke: paintStroke,
      mark: paintMark,
      transition: { state: transitionState, compose: composeTransition },
      // the weather in pencil: rain in the water's blue, leaves in green, snow outlined in grey
      air: (ctx, particles, tokens) => paintAir(ctx, particles, tokens, { rain: tokens.water, leaf: tokens.leaf, petal: tokens.petal, snow: tokens.ink4, haze: tokens.mist }),
      helpers(kit) {
        kit.colour = (o) => colour(kit, o);
        kit.strata = (o) => strata(kit, o);
        kit.plant = (o) => plant(kit, o);
        kit.leaf = (o) => leafShape(kit, o);
        kit.cell = (o) => cell(kit, o);
        kit.cycle = (o) => cycle(kit, o);
        kit.note = (o) => note(kit, o);
        kit.stipple = (o) => stipple(kit, o);
        kit.sun = (o) => sun(kit, o);
        kit.cloud = (o) => cloud(kit, o);
        kit.water = (o) => water(kit, o);
      },
      // the pencil's grain: the paper's valleys take pigment out of what the shot drew
      afterPaint(ctx, draw, { cam, size, paper }) {
        toothMask(ctx, paper, size, cam);
      },
    },
    options,
  );
}

// the style, for code that loads a style by its name (the gallery)
export default colouredPencil;
