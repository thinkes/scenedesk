// Through the loupe: a loupe ring opens onto the next, closer picture, 1 s by default.
export function apply({ dur, means, why }) {
  return { kind: 'loupe-zoom', dur, means, why: why || 'Into the loupe: the detail of the record, close.' };
}
