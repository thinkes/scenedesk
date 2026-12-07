export function apply({ dur, means, why }) {
  return { kind: 'film-dissolve', dur, means, why: why || 'A quiet optical dissolve across time.' };
}
