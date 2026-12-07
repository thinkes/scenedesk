// Iris, time: the iris transition, 1.0 s by default.
export function apply({ dur, means, why }) {
  return { kind: 'iris', dur, means, why: why || "A ring opens on the next scene: time moves on, the way an eye opens on a new morning." };
}
