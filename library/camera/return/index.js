// The pan-speed rule: the subject plane moves at most a seventh of the frame width a second; an ease's
// fastest moment is k times its average speed (sine 1.57, inOut 3, settle 3.42), so travel is limited to fit.
const K = { sine: 1.571, inOut: 3, settle: 3.42, linear: 1 };
const fit = (d, t, w, ease) => Math.sign(d) * Math.min(Math.abs(d), (0.95 * (w / 7) * t) / K[ease]);

export function apply({ x, y, push, away }, ctx) {
  const dur = ctx.dur ?? 6;
  return [
    { at: ctx.from, x: x + fit(away, dur, ctx.size.w, 'sine'), y, push, why: 'near, not yet at, a view we have seen' },
    { at: ctx.at(dur), x, y, push, ease: 'sine', why: 'back to that view, which now means something else' },
  ];
}
