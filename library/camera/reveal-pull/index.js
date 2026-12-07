// The pan-speed rule: the subject plane moves at most a seventh of the frame width a second; an ease's
// fastest moment is k times its average speed (sine 1.57, inOut 3, settle 3.42), so travel is limited to fit.
const K = { sine: 1.571, inOut: 3, settle: 3.42, linear: 1 };
const fit = (d, t, w, ease) => Math.sign(d) * Math.min(Math.abs(d), (0.95 * (w / 7) * t) / K[ease]);

export function apply({ push, hold }, ctx) {
  const dur = ctx.dur ?? 6;
  const c = { x: ctx.size.w / 2, y: ctx.size.h / 2 };
  const x = (ctx.subject.x - c.x) * push;
  const y = (ctx.subject.y - c.y) * push;
  const h = Math.min(hold, dur - 1.5);
  return [
    { at: ctx.from, x, y, push, why: 'close on the detail, before we know what it is part of' },
    { at: ctx.at(h), x, y, push },
    { at: ctx.at(dur), x: 0, y: 0, push: 0, ease: 'settle', why: 'pull back: now we see what it belongs to' },
  ];
}
