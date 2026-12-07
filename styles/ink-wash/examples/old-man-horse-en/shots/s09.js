// s09 home (l14): winter night. The son sits in the hut's doorway with his crutch, the old man beside him, in the
// one pool of lamplight; snow falls outside it. "Father and son both survived."
import { oldMan, skyWash, son } from './land.js';

export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  skyWash(f, { color: k.tokens.indigo, alpha: 1, depth: 0.9, key: 'night-sky' });
  k.mountains({ key: 'night-far', x: w * 0.6, y: h * 0.6, w: w * 2.2, h: h * 0.3, z: 3.2, tone: 0.4, peaks: 5, color: k.tokens.indigo });
  k.moon({ key: 'moon', x: w * 0.8, y: h * 0.2, r: 46, z: 3.2, tone: 0.18 });
  k.house({ key: 'hut-near', kind: 'hut', x: w * 0.4, y: h * 0.86, h: h * 0.58, z: 1.15 });
  k.tree({ kind: 'bare', key: 'winter-tree', x: w * 0.78, y: h * 0.95, h: h * 0.55, z: 1.1 });
  son(f, { x: w * 0.38, y: h * 0.9, h: h * 0.3, pose: 'sit', facing: 1, staff: true });
  oldMan(f, { x: w * 0.5, y: h * 0.92, h: h * 0.36, facing: -1 });
}
