// Ink bloom, quick: the ink-bloom transition, 0.8 s by default.
export function apply({ dur, means, why }) {
  return { kind: 'ink-bloom', dur, means, why: why || "The ink bloom in under a second: a change of time or place that should not stop the story." };
}
