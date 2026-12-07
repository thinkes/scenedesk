// Slide the papers: the archive's records are slid off the table and the next ones on, 1 s by default.
export function apply({ dur, means, why }) {
  return { kind: 'slide-change', dur, means, why: why || 'The papers are slid away and the next ones laid down: the record moves on.' };
}
