export function apply({ gain, radius }, ctx) {
  return [{ at: ctx.from, warmth: 0.5, exposure: -1, pools: [{ x: ctx.subject.x, y: ctx.subject.y, r: ctx.size.h * radius, gain }], vignette: 0.3, flicker: { amount: 0.04, rate: 1.2 }, why: 'night: one lamp, and only what it lights matters' }];
}
