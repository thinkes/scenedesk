// The pan-speed rule: the subject plane moves at most a seventh of the frame width a second; an ease's
// fastest moment is k times its average speed, so travel is limited to fit (seen at the pulled-back scale).
const K = { inOut: 3 };
const fit = (d, t, w, scale) => Math.sign(d) * Math.min(Math.abs(d), (0.95 * (w / 7) * t * scale) / K.inOut);

export function apply({ amount, x, y, delay, move }, ctx) {
  const dur = ctx.dur ?? 6;
  const d = Math.min(delay, Math.max(0, dur - move - 1));
  const scale = 1 + amount;
  return [
    { at: ctx.from, x: 0, y: 0, push: 0, why: 'on the last part of the page as it is drawn' },
    { at: ctx.at(d), x: 0, y: 0, push: 0 },
    { at: ctx.at(d + move), x: fit(x, move, ctx.size.w, scale), y: fit(y, move, ctx.size.w, scale), push: -amount, ease: 'inOut', why: 'back over the whole page: everything the film drew, seen together, is its summary' },
  ];
}
