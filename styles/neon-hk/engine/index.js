// Neon Hong Kong cinema style (Wong Kar-wai mood): nocturnal jade & crimson-amber neon grading, deterministic
// step-printing echoes, foreground doorframes/rain glass, 35mm grain and optional 2.39:1 letterbox.
import { applyGrade } from '../../../engine/runtime/grade.js';
import { sheetStyle } from '../../../engine/runtime/sheet.js';
import { composeTransition, drawNight, makeNight, paintMark, paintStroke, transitionState } from './compose.js';
import { bokeh, monologue, neonSign, occlusion, sceneCard, silhouette, timestamp } from './parts.js';

/** @param {{ palette?: object, letterbox?: boolean | number, grain?: number }} [options] */
export function neonHk(options = {}) {
  const letterbox = options.letterbox ?? 2.39;
  const grain = options.grain ?? 0.055;
  return sheetStyle(
    {
      slug: 'neon-hk',
      name: 'Neon Hong Kong cinema',
      json: new URL('../style.json', import.meta.url),
      fixedPaper: true,
      paper: { make: makeNight, draw: drawNight },
      stroke: paintStroke,
      mark: paintMark,
      subtitle: (tokens) => ({ color: tokens.ink, halo: tokens.shadow }),
      transition: { state: transitionState, compose: composeTransition },
      grade: (ctx, { t, size, seed }) =>
        applyGrade(ctx, size, {
          preset: 'neon-hk',
          grain,
          letterbox: size.w > size.h ? letterbox : false,
          t,
          seed,
        }),
      helpers(kit) {
        kit.bokeh = (o) => bokeh(kit, o);
        kit.neonSign = (o) => neonSign(kit, o);
        kit.silhouette = (o) => silhouette(kit, o);
        kit.sceneCard = (o) => sceneCard(kit, o);
        kit.timestamp = (o) => timestamp(kit, o);
        kit.monologue = (o) => monologue(kit, o);
        kit.occlusion = (o) => occlusion(kit, o);
      },
    },
    options,
  );
}

export default neonHk;
