export function apply({ dur, means, why }) {
  return { kind: 'spread-wipe', dur, means, why: why || 'Turning cleanly to the next editorial spread.' };
}
