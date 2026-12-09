// Act II (4.8 - 36.0 s): 3-Lane 6-Era Synchronous Evolution Arena.
import { LANES, STEP_SECONDS } from './chronicle.js';
import { drawEvolutionPelican } from './pelican-renderer.js';

export function draw(f) {
  const maxGen = LANES[0].generations.length - 1;
  const raw = Math.floor(f.lt / STEP_SECONDS);
  const genIndex = Math.min(maxGen, Math.max(0, raw));
  const local = f.lt - genIndex * STEP_SECONDS;
  const stepP = genIndex === 0 ? 1 : Math.min(1, local / 0.72);
  const smoothMilestone = Math.min(maxGen, genIndex === 0 ? 0 : genIndex - 1 + Math.min(1, local / 0.65));

  f.kit.timelineBar({
    title: 'Pelican-on-Bicycle Chronicle · illustration redrawn in code, not model output',
    startLabel: '2024.05',
    endLabel: '2026.11',
    total: LANES[0].generations.length,
    active: smoothMilestone,
  });

  f.kit.arenaLanes({
    t: f.t,
    lanes: LANES,
    genIndex,
    prevGenIndex: Math.max(0, genIndex - 1),
    stepP,
    drawLane: drawEvolutionPelican,
  });
}
