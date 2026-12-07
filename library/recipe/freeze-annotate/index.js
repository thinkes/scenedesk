import { apply as vignette } from '../../light/vignette/index.js';

export function apply({ hold }, ctx) {
  return {
    why: 'stop the picture to point at what matters',
    shots: [{
      part: 'freeze', size: 'medium', angle: 'eye',
      time: [{ at: ctx.from, rate: 1 }, { at: ctx.at(0.4), rate: 0, ease: 'out', why: 'freeze: look here' }, { at: ctx.at(0.4 + hold), rate: 0 }, { at: ctx.at(0.9 + hold), rate: 1, why: 'and on' }],
      light: [...vignette({ amount: 0.25 }, ctx), { at: ctx.at(0.4), exposure: -0.25, why: 'dim a little while we point' }, { at: ctx.at(0.4 + hold), exposure: 0, why: 'back to the scene' }],
      marks: ['circle', 'arrow', 'label'], why: 'circle it, point to it, name it',
    }],
  };
}
