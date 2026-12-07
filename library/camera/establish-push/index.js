// The pan-speed rule: the subject plane moves at most a seventh of the frame width a second; an ease's
// fastest moment is k times its average speed (sine 1.57, inOut 3, settle 3.42), so travel is limited to fit.
const K = { sine: 1.571, inOut: 3, settle: 3.42, linear: 1 };
const fit = (d, t, w, ease) => Math.sign(d) * Math.min(Math.abs(d), (0.95 * (w / 7) * t) / K[ease]);

export function apply({ push, toward, hold }, ctx) {
  const dur = ctx.dur ?? 6;
  const c = { x: ctx.size.w / 2, y: ctx.size.h / 2 };
  const k = push + (1 - push) * toward;
  const t = Math.max(1, dur - hold);
  return [
    { at: ctx.from, x: 0, y: 0, push: 0, why: 'the whole place first, so the viewer knows where we are' },
    { at: ctx.at(Math.min(hold, dur - 1)), x: 0, y: 0, push: 0 },
    { at: ctx.at(Math.min(hold, dur - 1) + t), x: fit((ctx.subject.x - c.x) * k, t, ctx.size.w, 'sine'), y: fit((ctx.subject.y - c.y) * k, t, ctx.size.w, 'sine'), push, ease: 'sine', why: 'then in, toward what the story is about' },
  ];
}
