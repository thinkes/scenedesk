// What the shader needs to draw a transition, made from the incoming shot's transition and its progress:
// the kind, p (linear, for masks that must grow evenly) and e (eased, for motion), and for ink-bloom the keyed
// points the blots grow from. Each kind's meanings come from style.json (§6.14):
//   ink-bloom      a blot of ink spreads and the next shot is inside it (time, place, chapter)
//   paper-fade     through blank paper (chapter, time)
//   scroll         the scroll is pulled on to the next scene (place, link)
//   ink-drip       ink runs down over the picture (time, chapter)
//   mist-dissolve  mist rises and clears on the next scene (time, place)
//   brush-sweep    one broad stroke wipes across (place, contrast, chapter)
//   match-cut, zoom-through, foreground-pass: the shared kinds
import { rand } from '../../../engine/runtime/random.js';

const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);

/**
 * @param {{ kind: string, dur: number }} tr
 * @param {number} p 0 … 1 through the transition window
 * @param {string} shotId the incoming shot
 * @param {{ w: number, h: number }} size
 */
export function transitionState(tr, p, shotId, size) {
  const e = tr.kind === 'scroll' || tr.kind === 'zoom-through' ? easeInOut(p) : p;
  const state = { kind: tr.kind, p, e, seeds: [], sweep: [1, 0.18] };
  if (tr.kind === 'ink-bloom') {
    const n = 3 + Math.floor(rand('bloom', shotId, 'n') * 3);
    for (let i = 0; i < n; i++) {
      const x = size.w * (0.18 + 0.64 * rand('bloom', shotId, i, 'x'));
      const y = size.h * (0.22 + 0.56 * rand('bloom', shotId, i, 'y'));
      const reach = 0.55 + 0.45 * rand('bloom', shotId, i, 'r');
      state.seeds.push([x, y, reach]);
    }
  }
  if (tr.kind === 'brush-sweep') {
    const a = (rand('sweep', shotId) - 0.5) * 0.5;
    state.sweep = [Math.cos(a), Math.sin(a) + 0.18];
  }
  return state;
}
