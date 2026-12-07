// Brush sweep: the brush-sweep transition, 0.8 s by default.
export function apply({ dur, means, why }) {
  return { kind: 'brush-sweep', dur, means, why: why || "One broad dry-brush stroke wipes across and leaves the next scene: a decisive change, a contrast, a new chapter." };
}
