// s06 the loop (l07): the trap as a map of three words, read from above: spent, harder to stop, spend more, and the
// arrow that goes back to the start.
import { relationMap } from '/@scenedesk/techniques/relation-map/index.js';

export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const at = (a) => Math.max(0, f.at(a));
  relationMap(k, f, {
    nodes: [
      { id: 'spent', x: w * 0.2, y: h * 0.3, label: 'spent', at: at('l07@spent'), r: 84, draw: (f, n) => k.icon('coin', { key: 'n-spent', x: n.x, y: n.y, size: n.r * 1.15, p: n.p, color: k.tokens.ink }) },
      { id: 'hard', x: w * 0.5, y: h * 0.56, label: 'harder to stop', at: at('l07@harder'), r: 84, draw: (f, n) => k.icon('warning', { key: 'n-hard', x: n.x, y: n.y, size: n.r * 1.0, p: n.p, color: k.tokens.ink }) },
      { id: 'more', x: w * 0.8, y: h * 0.3, label: 'spend more', at: at('l07@spend'), r: 84, draw: (f, n) => k.icon('coin', { key: 'n-more', x: n.x, y: n.y, size: n.r * 1.15, p: n.p, color: k.tokens.ink }) },
    ],
    edges: [
      { from: 'spent', to: 'hard', at: at('l07@harder') },
      { from: 'hard', to: 'more', at: at('l07@spend') },
      { from: 'more', to: 'spent', at: at('l07@spend.end') - 0.2 },
    ],
    appear: 0.7,
    labelSize: 50,
  });
}
