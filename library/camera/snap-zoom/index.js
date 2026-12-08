export function apply({ push, at, snapDur, why }, ctx) {
  const dur = ctx.dur ?? 4;
  const start = Math.min(at, Math.max(0.1, dur - snapDur - 0.1));
  const end = Math.min(dur, start + snapDur);
  const reason = why || 'snap straight into the key prop for deadpan emphasis';
  return [
    { at: ctx.from, x: 0, y: 0, push: 0, why: 'hold dead-center before the snap' },
    { at: ctx.at(start), x: 0, y: 0, push: 0 },
    { at: ctx.at(end), x: 0, y: 0, push, ease: 'out', snap: true, why: reason },
  ];
}
