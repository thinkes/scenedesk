// Wipe, quick: the wipe transition, 0.8 s by default.
export function apply({ dur, means, why }) {
  return { kind: 'wipe', dur, means, why: why || "A slanted accent edge sweeps the old picture away: a decisive change, a contrast, a new chapter." };
}
