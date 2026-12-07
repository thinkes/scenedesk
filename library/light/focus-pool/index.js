export function apply({ gain, radius, dim }, ctx) {
  return [
    { at: ctx.from, exposure: 0, pools: [], why: 'the whole picture' },
    { at: ctx.at(Math.min(1.2, (ctx.dur ?? 6) / 2)), exposure: dim, pools: [{ x: ctx.subject.x, y: ctx.subject.y, r: ctx.size.h * radius, gain }], ease: 'sine', why: 'the light gathers on what matters' },
  ];
}
