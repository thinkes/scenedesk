// The archive light-table style (§6.4): history, evidence and events. Real material lies on an evenly lit table
// (documents, photographs, slides, negatives); a loupe is pressed down over a detail; reference tags, dates and
// sources are pinned beside it; the archivist's red grease pencil marks what matters. The table stays put and the
// papers change on it.
//
//   import { archive } from '/@scenedesk/styles/archive/engine/index.js';
//   defineFilm({ style: archive(), shots: [ … ] });
//
// A sheet style (engine/runtime/sheet.js) with a fixed table: inside a transition only what lies on the table
// moves. Options: { palette: { … } } overrides tokens.
import { sheetStyle } from '../../../engine/runtime/sheet.js';
import { document, photo, slide, strip } from './desk.js';
import { paintMark, paintStroke, paintText } from './pen.js';
import { composeTransition, drawTable, makeTable, transitionState } from './table.js';
import { applyLenses, label, loupe, pin, redact, stamp, tag, tape, thread } from './tools.js';

/**
 * @param {{ palette?: object }} [options]
 */
export function archive(options = {}) {
  const lenses = [];
  return sheetStyle(
    {
      slug: 'archive',
      name: 'Archive light table',
      json: new URL('../style.json', import.meta.url),
      paper: { make: makeTable, draw: drawTable },
      fixedPaper: true,
      stroke: paintStroke,
      mark: paintMark,
      text: paintText,
      transition: { state: transitionState, compose: composeTransition },
      helpers(kit) {
        kit.document = (o) => document(kit, o);
        kit.photo = (o) => photo(kit, o);
        kit.slide = (o) => slide(kit, o);
        kit.strip = (o) => strip(kit, o);
        kit.loupe = (o) => loupe(kit, lenses, o);
        kit.pin = (o) => pin(kit, o);
        kit.tag = (o) => tag(kit, o);
        kit.tape = (o) => tape(kit, o);
        kit.stamp = (o) => stamp(kit, o);
        kit.redact = (o) => redact(kit, o);
        kit.thread = (o) => thread(kit, o);
        kit.label = (o) => label(kit, o);
      },
      // the loupe magnifies the shot as it was painted
      afterPaint(ctx, draw, { canvas, tokens }) {
        applyLenses(ctx, canvas, lenses, tokens);
      },
    },
    options,
  );
}

// the style, for code that loads a style by its name (the gallery)
export default archive;
