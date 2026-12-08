export function apply({ fromFocus, toFocus, hold, why }, ctx) {
  const dur = ctx.dur ?? 5;
  const start = Math.min(hold, Math.max(0, dur - 0.8));
  const end = Math.min(dur, start + Math.max(0.8, Math.min(2.2, dur - start)));
  const reason = why || (toFocus > fromFocus ? 'shift focus from the foreground to what waits behind' : 'pull focus back to what stands closest');
  return [
    { at: ctx.from, x: 0, y: 0, push: 0, focus: fromFocus, why: 'hold focus on the first plane' },
    { at: ctx.at(start), x: 0, y: 0, push: 0, focus: fromFocus },
    { at: ctx.at(end), x: 0, y: 0, push: 0, focus: toFocus, ease: 'inOut', why: reason },
  ];
}
