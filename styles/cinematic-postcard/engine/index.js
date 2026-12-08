// Cinematic postcard commercial/anthem style: full-bleed 35mm photographic match-cuts aligned to a shared
// horizon arc, curved editorial serif typography, accelerating anthem percussion and mirror-still releases.
import { sheetStyle } from '../../../engine/runtime/sheet.js';
import { composeTransition, drawStage, gradeFrame, makeStage, paintMark, paintStroke, transitionState } from './compose.js';
import { arcTitle, atmosphereGlow, horizonScene, horizonWord, matchPlate } from './parts.js';

/** @param {{ palette?: object }} [options] */
export function cinematicPostcard(options = {}) {
  return sheetStyle(
    {
      slug: 'cinematic-postcard',
      name: 'Cinematic postcard',
      json: new URL('../style.json', import.meta.url),
      paper: { make: makeStage, draw: drawStage },
      stroke: paintStroke,
      mark: paintMark,
      subtitle: (tokens) => ({ color: tokens.ivory, halo: tokens.black }),
      transition: { state: transitionState, compose: composeTransition },
      grade: gradeFrame,
      helpers(kit) {
        kit.matchPlate = (name, o) => matchPlate(kit, name, o);
        kit.horizonScene = (o) => horizonScene(kit, o);
        kit.arcTitle = (o) => arcTitle(kit, o);
        kit.horizonWord = (o) => horizonWord(kit, o);
        kit.atmosphereGlow = (o) => atmosphereGlow(kit, o);
      },
    },
    options,
  );
}

export default cinematicPostcard;
