import { apply as hold } from '../../camera/hold-breathe/index.js';

export function apply({ toward }, ctx) {
  const dur = ctx.dur ?? 6;
  const [a, b] = toward === 'cool' ? [0.5, -0.4] : [-0.4, 0.5];
  return {
    why: 'the hinge: fortune turns here',
    shots: [{
      part: 'turn', size: 'medium', angle: 'eye', camera: hold({ push: 0.02 }, ctx),
      light: [{ at: ctx.from, warmth: a, why: toward === 'cool' ? 'good fortune, warm' : 'bad fortune, cold' }, { at: ctx.at(dur * 0.4), warmth: b, exposure: toward === 'cool' ? -0.3 : 0, ease: 'sine', why: 'the light turns with the luck' }],
      time: [{ at: ctx.from, rate: 1 }, { at: ctx.at(dur * 0.55), rate: 0.4, why: 'slow: the one stroke that changes everything' }],
      why: 'hold, and let the change be felt',
    }],
  };
}
