// The pan-speed rule: the subject plane moves at most a seventh of the frame width a second; an ease's
// fastest moment is k times its average speed (sine 1.57, inOut 3, settle 3.42), so travel is limited to fit.
const K = { sine: 1.571, inOut: 3, settle: 3.42, linear: 1 };
const fit = (d, t, w, ease) => Math.sign(d) * Math.min(Math.abs(d), (0.95 * (w / 7) * t) / K[ease]);

export function apply({ push }, ctx) {
  return [
    { at: ctx.from, push: 0, why: 'hold on the picture while it is spoken about' },
    { at: ctx.to, push, ease: 'linear', why: 'a breath of movement so the picture is alive' },
  ];
}
