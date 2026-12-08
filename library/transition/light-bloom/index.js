export function apply({ dur, means, why }) {
  return { kind: 'light-bloom', dur, means, why: why || 'Warm optical light blooms into the next horizon.' };
}
