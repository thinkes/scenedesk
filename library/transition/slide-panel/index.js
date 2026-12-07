export function apply({ dur, means, why }) {
  return { kind: 'slide-panel', dur, means, why: why || 'Sliding cleanly to the next product workflow screen.' };
}
