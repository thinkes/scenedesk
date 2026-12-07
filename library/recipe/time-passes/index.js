import { apply as mist } from '../../atmosphere/mist-drift/index.js';
import { apply as dissolve } from '../../transition/mist-dissolve/index.js';

export function apply({ rate }, ctx) {
  return {
    why: 'time passes in front of us, in one place',
    shots: [{
      part: 'lapse', size: 'wide', angle: 'eye', time: [{ at: ctx.from, rate, why: 'time runs fast: the days go by' }],
      light: [{ at: ctx.from, warmth: -0.3, exposure: -0.3, why: 'morning' }, { at: ctx.to, warmth: 0.6, exposure: -0.35, ease: 'linear', why: 'to evening, and on' }],
      atmosphere: mist({ density: 0.6, wind: 40 }, ctx), why: 'the same place, hours or seasons passing',
    }],
    next: { transition: dissolve({ dur: 1.6, means: 'time', why: 'and then, much later' }, ctx) },
  };
}
