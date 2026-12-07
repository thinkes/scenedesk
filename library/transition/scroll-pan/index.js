// Scroll on: the scroll transition, 1.6 s by default.
export function apply({ dur, means, why }) {
  return { kind: 'scroll', dur, means, why: why || "The scroll is pulled on to the next scene, as if the eye travels along the painting: another place on the same journey, or a link between two." };
}
