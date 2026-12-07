// Sink through: the coloured-pencil picture rises away and the layer beneath comes up, 1.2 s by default.
export function apply({ dur, means, why }) {
  return { kind: 'sink', dur, means, why: why || 'Down through the layer: what lies beneath.' };
}
