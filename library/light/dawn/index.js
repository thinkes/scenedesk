export function apply({ rise }, ctx) {
  const keys = [{ at: ctx.from, warmth: -0.35, exposure: -0.45, dir: 95, elevation: 6, relief: 0.5, why: 'dawn: cool and low, the day not begun' }];
  if (rise) keys.push({ at: ctx.to, warmth: 0.15, exposure: -0.1, elevation: 14, ease: 'sine', why: 'the sun comes up and warms the paper' });
  return keys;
}
