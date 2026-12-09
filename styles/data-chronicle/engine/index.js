// Data chronicle style: dark fintech terminal data-cinema stage with 3-second contrast hook,
// silky 30fps bar chart race, rank-trajectory ribbons, 2D bubble drift and share stream flows.
import { sheetStyle } from '../../../engine/runtime/sheet.js';
import { composeTransition, drawStage, gradeFrame, makeStage, paintMark, paintStroke, transitionState } from './compose.js';
import { barRace, bubbleDrift, bumpChart, dataHook, streamShare } from './parts.js';
import { dynamicTicks, formatParts, formatValue, pacedYear, smoothRankingAtYear, snapshotAtYear, valueAtYear } from './series.js';

/** @param {{ palette?: object }} [options] */
export function dataChronicle(options = {}) {
  return sheetStyle(
    {
      slug: 'data-chronicle',
      name: 'Data chronicle',
      json: new URL('../style.json', import.meta.url),
      paper: { make: makeStage, draw: drawStage },
      stroke: paintStroke,
      mark: paintMark,
      subtitle: (tokens) => ({ color: tokens.ink, halo: tokens.black }),
      transition: { state: transitionState, compose: composeTransition },
      grade: gradeFrame,
      helpers(kit) {
        kit.dataHook = (o) => dataHook(kit, o);
        kit.barRace = (o) => barRace(kit, o);
        kit.bumpChart = (o) => bumpChart(kit, o);
        kit.bubbleDrift = (o) => bubbleDrift(kit, o);
        kit.streamShare = (o) => streamShare(kit, o);
        kit.series = { valueAtYear, snapshotAtYear, smoothRankingAtYear, pacedYear, dynamicTicks, formatParts, formatValue };
      },
    },
    options,
  );
}

export default dataChronicle;
