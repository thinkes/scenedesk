export function apply({ dur, means, why }) {
  return { kind: 'paper-rip', dur, means, why: why || 'A torn newsprint edge reveals the next piece of evidence.' };
}
