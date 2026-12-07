// Detail view: the detail circle on the drawing grows into the enlarged next drawing, 1.1 s by default.
export function apply({ dur, means, why, at }) {
  return { kind: 'detail-view', dur, means, why: why || 'Into the detail circle: the part that does the work, enlarged.', at };
}
