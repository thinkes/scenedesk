// The pan-speed rule: the subject plane moves at most a seventh of the frame width a second; an ease's
// fastest moment is k times its average speed (sine 1.57, inOut 3, settle 3.42), so travel is limited to fit.
const K = { sine: 1.571, inOut: 3, settle: 3.42, linear: 1 };
const fit = (d, t, w, ease) => Math.sign(d) * Math.min(Math.abs(d), (0.95 * (w / 7) * t) / K[ease]);

export function apply({ from }, ctx) {
  // the tilt takes the first 85 % of the part, then holds on the subject: its travel is fitted to that time
  const move = (ctx.dur ?? 6) * 0.85;
  return [
    { at: ctx.from, y: fit(from, move, ctx.size.w, 'settle'), why: 'below the subject, on the ground it stands on' },
    { at: ctx.at(move), y: 0, ease: 'settle', why: 'tilt up and settle on the subject' },
  ];
}
