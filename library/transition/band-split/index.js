export function apply({ dur, means, why }) {
  return { kind: 'band-split', dur, means, why: why || 'The card parts horizontally to reveal the contrast behind it.' };
}
