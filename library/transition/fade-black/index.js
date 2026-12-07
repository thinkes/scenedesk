export function apply({ dur, means, why }) {
  return { kind: 'fade-black', dur, means, why: why || 'A dip to darkness separating two chapters of the night.' };
}
