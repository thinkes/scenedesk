// The pan-speed rule: the subject plane moves at most a seventh of the frame width a second; an ease's
// fastest moment is k times its average speed (sine 1.57, inOut 3, settle 3.42), so travel is limited to fit.
const K = { sine: 1.571, inOut: 3, settle: 3.42, linear: 1 };
const fit = (d, t, w, ease) => Math.sign(d) * Math.min(Math.abs(d), (0.95 * (w / 7) * t) / K[ease]);

export function apply({ dx, dy }, ctx) {
  return [
    { at: ctx.from, x: 0, y: 0, why: 'with the subject as it sets off' },
    { at: ctx.to, x: dx, y: dy, ease: 'linear', follow: true, why: 'keep pace with the subject' },
  ];
}
