import { apply as pull } from '../../camera/reveal-pull/index.js';

export function apply(_, ctx) {
  return {
    why: 'a reveal: the detail first, its meaning when we see the whole',
    shots: [{
      part: 'reveal', size: 'close', angle: 'eye', camera: pull({ push: 0.12, hold: 1 }, ctx),
      light: [{ at: ctx.from, exposure: -0.5, pools: [{ x: ctx.subject.x, y: ctx.subject.y, r: ctx.size.h * 0.3, gain: 0.8 }], why: 'only the detail is lit' }, { at: ctx.to, exposure: 0, pools: [], ease: 'sine', why: 'the light comes up on the whole' }],
      why: 'close on the detail, then out to what it belongs to',
    }],
  };
}
