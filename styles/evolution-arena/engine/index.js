// Evolution arena style: dark obsidian-aurora benchmark & multi-faction chronicle stage with a 3D split-hero
// blueprint cold open, radial motion-blur portal-zoom transition, and clean synchronous 3D-flip arena lanes.
import { sheetStyle } from '../../../engine/runtime/sheet.js';
import { composeTransition, drawStage, gradeFrame, makeStage, paintMark, paintStroke, transitionState } from './compose.js';
import { arenaLanes, coldOpen3D, springOut, timelineBar } from './parts.js';

/** @param {{ palette?: object }} [options] */
export function evolutionArena(options = {}) {
  return sheetStyle(
    {
      slug: 'evolution-arena',
      name: 'Evolution arena',
      json: new URL('../style.json', import.meta.url),
      paper: { make: makeStage, draw: drawStage },
      stroke: paintStroke,
      mark: paintMark,
      subtitle: (tokens) => ({ color: tokens.ink, halo: tokens.black }),
      transition: { state: transitionState, compose: composeTransition },
      grade: gradeFrame,
      helpers(kit) {
        kit.coldOpen3D = (o) => coldOpen3D(kit, o);
        kit.timelineBar = (o) => timelineBar(kit, o);
        kit.arenaLanes = (o) => arenaLanes(kit, o);
        kit.springOut = springOut;
      },
    },
    options,
  );
}

export default evolutionArena;
