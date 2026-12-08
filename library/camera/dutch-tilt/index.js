export function apply({ angle, push, hold, why }, ctx) {
  const dur = ctx.dur ?? 4;
  const start = Math.min(hold, Math.max(0, dur - 0.8));
  const end = Math.min(dur, start + Math.max(0.8, Math.min(2.2, dur - start)));
  const reason = why || 'tilt the horizon off-kilter as suspicion sets in';
  const basePush = Math.max(push, Math.min(0.11, Math.abs(angle) * 0.75 + 0.03));
  return [
    { at: ctx.from, x: 0, y: 0, push: basePush, rotate: 0, why: 'start level before the room tilts' },
    { at: ctx.at(start), x: 0, y: 0, push: basePush, rotate: 0 },
    { at: ctx.at(end), x: 0, y: 0, push: Math.min(0.12, basePush + 0.03), rotate: angle, ease: 'inOut', why: reason },
  ];
}
