// Act I (0.0 - 4.8 s): 16:9 3D Split-Hero Blueprint Cold Open.
import { LANES } from './chronicle.js';
import { drawColdOpenBlueprint } from './pelican-renderer.js';

export function draw(f) {
  f.kit.coldOpen3D({
    t: f.t,
    p: f.p,
    eyebrow: 'SVG CODING BENCHMARK · 2024 – 2026',
    titleTop: '36 Seconds',
    titleAccent: '3 Labs · 6 Eras',
    subtitle: 'Same prompt: draw a pelican riding a bicycle in pure SVG',
    factions: LANES.map((l) => ({ label: l.pill, color: l.color })),
    windowTitle: 'pelican-riding-bicycle.svg',
    windowBadge: 'PURE SVG',
    prompt: '> <svg> pelican riding a bicycle',
    drawPreview: drawColdOpenBlueprint,
  });
}
