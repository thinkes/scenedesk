// Shot 5 (l05–l06): Anomaly 1 — Lion Brewery on Broad Street: 70+ workers beside the pump, 0 deaths.
import { countGrid } from '/@scenedesk/techniques/counting/index.js';

export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const s = k.safe;
  const card = k.document({
    key: 's5-card', kind: 'card', x: w * 0.3, y: h * 0.52, w: s.w * 0.38, h: s.h * 0.62, rotate: -2,
    title: 'LION BREWERY',
    size: h * 0.032,
    text: ['Over 70 workers', 'Daily malt beer ration', 'Never used the pump'],
    typed: f.between(1.2, 5.0),
    p: f.between(0.2, 1.1),
  });
  // 7 dots (10 workers each), 0 highlighted in red
  countGrid(k, f, {
    n: 7, cols: 4, highlight: 0,
    label: '70+ workers · 0 deaths',
    box: { x: s.x + s.w * 0.52, y: s.y + s.h * 0.2, w: s.w * 0.42, h: s.h * 0.42 },
    labelSize: h * 0.036,
    p: f.between(4.4, 8.2),
  });
  k.stamp({ key: 's5-st', x: card.x + card.w * 0.08, y: card.y + card.h * 0.32, text: '0 DEATHS', rotate: -7, size: h * 0.04, p: f.between(8.4, 9.6) });
}
