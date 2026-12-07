// The pan-speed rule: the subject plane moves at most a seventh of the frame width a second; an ease's
// fastest moment is k times its average speed (sine 1.57, inOut 3, settle 3.42), so travel is limited to fit.
const K = { sine: 1.571, inOut: 3, settle: 3.42, linear: 1 };
const fit = (d, t, w, ease) => Math.sign(d) * Math.min(Math.abs(d), (0.95 * (w / 7) * t) / K[ease]);

export function apply({ push }, ctx) {
  const dur = ctx.dur ?? 6;
  const c = { x: ctx.size.w / 2, y: ctx.size.h / 2 };
  return [
    { at: ctx.from, x: 0, y: 0, push: 0, why: 'the subject small in its world' },
    { at: ctx.at(dur), x: fit(ctx.subject.x - c.x, dur, ctx.size.w, 'sine'), y: fit(ctx.subject.y - c.y, dur, ctx.size.w, 'sine'), push, ease: 'sine', why: 'in on the small thing that will matter' },
  ];
}
