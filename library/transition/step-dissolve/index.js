export function apply({ dur, means, why }) {
  return { kind: 'step-dissolve', dur, means, why: why || 'Memories smear and drift across a step-printed dissolve.' };
}
