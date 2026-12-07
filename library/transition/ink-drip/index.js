// Ink drip: the ink-drip transition, 1.4 s by default.
export function apply({ dur, means, why }) {
  return { kind: 'ink-drip', dur, means, why: why || "Ink runs down over the picture and the next one is under it: time running out or running on, a darker chapter." };
}
