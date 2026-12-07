// The pan-speed rule: the subject plane moves at most a seventh of the frame width a second; an ease's
// fastest moment is k times its average speed (sine 1.57, inOut 3, settle 3.42), so travel is limited to fit.
const K = { sine: 1.571, inOut: 3, settle: 3.42, linear: 1 };
const fit = (d, t, w, ease) => Math.sign(d) * Math.min(Math.abs(d), (0.95 * (w / 7) * t) / K[ease]);

export function apply({ stations, hold }, ctx) {
  const dur = ctx.dur ?? 6;
  const legs = stations.length - 1;
  const move = legs > 0 ? Math.max(1, (dur - hold * stations.length) / legs) : 0;
  const keys = [{ at: ctx.from, x: stations[0], why: 'the first station' }];
  let t = hold;
  let x = stations[0];
  for (let i = 1; i < stations.length; i++) {
    keys.push({ at: ctx.at(t), x });
    x += fit(stations[i] - x, move, ctx.size.w, 'sine');
    t += move;
    keys.push({ at: ctx.at(t), x, ease: 'sine', why: 'on along the scroll to the next station' });
    t += hold;
  }
  return keys;
}
