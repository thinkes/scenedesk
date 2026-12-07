export function apply({ dur, means, why }) {
  return { kind: 'snap-wipe', dur, means, why: why || 'A sharp accent sweep onto the next commercial claim.' };
}
