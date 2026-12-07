export function apply({ amount }, ctx) {
  return [{ at: ctx.from, warmth: 0.75, exposure: -0.85, pools: [{ x: ctx.subject.x, y: ctx.subject.y, r: ctx.size.h * 0.32, gain: 1 }], flicker: { amount, rate: 2.4 }, vignette: 0.35, why: 'candlelight: warm, close, breathing' }];
}
