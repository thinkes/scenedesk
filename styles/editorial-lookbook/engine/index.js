// Editorial lookbook commercial style: warm cotton paper, subtle 35mm grain, matted product plates, serif
// headlines and monospace material specifications.
import { applyGrade } from '../../../engine/runtime/grade.js';
import { sheetStyle } from '../../../engine/runtime/sheet.js';
import { composeTransition, paintMark, paintStroke, transitionState } from './compose.js';
import { cta, masthead, plate, quote, spec, swatch } from './parts.js';

/** @param {{ palette?: object, grain?: number }} [options] */
export function editorialLookbook(options = {}) {
  const grain = options.grain ?? 0.04;
  return sheetStyle(
    {
      slug: 'editorial-lookbook',
      name: 'Editorial lookbook',
      json: new URL('../style.json', import.meta.url),
      stroke: paintStroke,
      mark: paintMark,
      transition: { state: transitionState, compose: composeTransition },
      grade: (ctx, { t, size, seed }) => applyGrade(ctx, size, { preset: 'editorial-35mm', grain, t, seed }),
      helpers(kit) {
        kit.masthead = (o) => masthead(kit, o);
        kit.plate = (o) => plate(kit, o);
        kit.spec = (o) => spec(kit, o);
        kit.quote = (o) => quote(kit, o);
        kit.swatch = (o) => swatch(kit, o);
        kit.cta = (o) => cta(kit, o);
      },
    },
    options,
  );
}

export default editorialLookbook;
