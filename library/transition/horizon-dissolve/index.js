export function apply({ dur, means, why }) {
  return { kind: 'horizon-dissolve', dur, means, why: why || 'One horizon breathes quietly into the next.' };
}
