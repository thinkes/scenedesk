// Zoom through: the zoom-through transition, 1 s by default.
export function apply({ dur, means, why }) {
  return { kind: 'zoom-through', dur, means, why: why || "The camera pushes into one element until it fills the frame, and the next shot begins inside it: a change of scale, from the world to the detail." };
}
