// Mist dissolve: the mist-dissolve transition, 1.6 s by default.
export function apply({ dur, means, why }) {
  return { kind: 'mist-dissolve', dur, means, why: why || "A pale wash rises over the frame and clears on the next scene: time passing quietly, or a journey to another place." };
}
