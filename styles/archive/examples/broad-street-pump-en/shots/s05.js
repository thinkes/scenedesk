// Shot 5 (l05–l06): Anomaly 1 — Lion Brewery on Broad Street: 70+ workers beside the pump, 0 deaths.
// The record is laid and typed while l05 names it; then each clause of l06 brings its own evidence, as it is
// said: the workers counted on "seventy workers", the stamp on "died", the grease pencil under the beer ration on
// "boiled beer". (Laid out all at once, the table stood still for the whole of l06.)
import { countGrid } from '/@scenedesk/techniques/counting/index.js';

const LINES = ['Over 70 workers', 'Daily malt beer ration', 'Never used the pump'];

export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const s = k.safe;
  const size = h * 0.032;
  const card = k.document({
    key: 's5-card', kind: 'card', x: w * 0.3, y: h * 0.52, w: s.w * 0.38, h: s.h * 0.62, rotate: -2,
    title: 'LION BREWERY',
    size,
    text: LINES,
    typed: f.between(1.2, 5.0),
    p: f.between(0.2, 1.1),
  });
  // 7 dots (10 workers each), 0 highlighted in red: counted from "seventy", the label written on "not one of them died"
  countGrid(k, f, {
    n: 7, cols: 4, highlight: 0,
    label: '70+ workers · 0 deaths',
    box: { x: s.x + s.w * 0.52, y: s.y + s.h * 0.2, w: s.w * 0.42, h: s.h * 0.42 },
    labelSize: h * 0.036,
    p: f.between('l06@seventy', 'l06@died.end', 'linear'),
  });
  k.stamp({ key: 's5-st', x: card.x + card.w * 0.08, y: card.y + card.h * 0.32, text: '0 DEATHS', rotate: -7, size: h * 0.04, p: f.between('l06@died', 'l06@died.end+0.4') });
  // "They drank boiled beer instead of pump water": the grease pencil under the ration, on the record itself.
  // The typed lines sit where kit.document puts them: m from the left edge, each 1.5 sizes below the one before.
  const m = Math.min(card.w, card.h) * 0.1;
  const under = -card.h / 2 + m + card.h * 0.2 + 1 * size * 1.5 + size * 0.62;
  const long = k.measure(LINES[1], { size, role: 'label', align: 'left' }).w;
  const [x, y] = card.at(-card.w / 2 + m - size * 0.15, under);
  const [x2, y2] = card.at(-card.w / 2 + m + long + size * 0.2, under);
  k.mark('underline', { key: 's5-beer', x, y, x2, y2, p: f.between('l06@drank', 'l06@beer.end') });
}
