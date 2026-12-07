// Ink bloom, slow: the ink-bloom transition, 1.8 s by default.
export function apply({ dur, means, why }) {
  return { kind: 'ink-bloom', dur, means, why: why || "A blot of ink spreads and the next scene is found inside it: a long passage of time, a new place, or a new chapter, with weight." };
}
