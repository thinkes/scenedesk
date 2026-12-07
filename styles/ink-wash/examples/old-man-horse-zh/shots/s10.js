// s10 pillow (the pause after z16): the way to the frontier, empty under snow, with only the wind. A breath for
// the nine in ten who did not come home.
import { skyWash } from './land.js';

export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  skyWash(f, { alpha: 0.95, depth: 0.95, key: 'snow-sky' });
  k.mountains({ key: 'road-far', x: w * 0.5, y: h * 0.58, w: w * 2.2, h: h * 0.3, z: 3.2, tone: 0.35, peaks: 6, color: k.tokens.indigo });
  k.wall({ key: 'road-wall', x: w * 0.62, y: h * 0.62, w: w * 0.8, h: h * 0.16, towers: 3, z: 2.4, tone: 0.55 });
  k.rocks({ key: 'road-rocks', x: w * 0.7, y: h * 0.93, h: h * 0.08, z: 1.1, tone: 0.7 });
  k.tree({ kind: 'bare', key: 'road-tree', x: w * 0.18, y: h * 0.96, h: h * 0.42, z: 1.1 });
}
