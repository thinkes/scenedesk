// Kinetic typography commercial ad style: bold Swiss headlines, counters, bars, cards and CTA lockups on a
// dark obsidian grid (or any brand palette override).
import { sheetStyle } from '../../../engine/runtime/sheet.js';
import { composeTransition, drawBoard, makeBoard, paintMark, paintStroke, transitionState } from './compose.js';
import { bar, card, counter, cta, headline, pill, rule, stomp } from './parts.js';

/** @param {{ palette?: object }} [options] */
export function kineticType(options = {}) {
  return sheetStyle(
    {
      slug: 'kinetic-type',
      name: 'Kinetic typography',
      json: new URL('../style.json', import.meta.url),
      paper: { make: makeBoard, draw: drawBoard },
      stroke: paintStroke,
      mark: paintMark,
      subtitle: (tokens) => ({ color: tokens.ink, halo: tokens.paper }),
      transition: { state: transitionState, compose: composeTransition },
      helpers(kit) {
        kit.headline = (o) => headline(kit, o);
        kit.counter = (o) => counter(kit, o);
        kit.card = (o) => card(kit, o);
        kit.pill = (o) => pill(kit, o);
        kit.bar = (o) => bar(kit, o);
        kit.rule = (o) => rule(kit, o);
        kit.cta = (o) => cta(kit, o);
        kit.stomp = (o) => stomp(kit, o);
      },
    },
    options,
  );
}

export default kineticType;
