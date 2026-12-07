// Slide over: the slide transition, 0.7 s by default.
export function apply({ dur, means, why }) {
  return { kind: 'slide', dur, means, why: why || "The picture slides on as the old one leaves: another place, a thing that goes with the last." };
}
