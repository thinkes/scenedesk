// Scan line: a ruled line sweeps across and leaves the next drawing behind it, 1 s by default.
export function apply({ dur, means, why }) {
  return { kind: 'scan-line', dur, means, why: why || 'The line sweeps on: the next step.' };
}
