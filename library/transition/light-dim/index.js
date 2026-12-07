// Dim the table: the archive's light goes down and comes up on the next records, 1.4 s by default.
export function apply({ dur, means, why }) {
  return { kind: 'light-dim', dur, means, why: why || 'The table goes dark and lights again: years lie between these records.' };
}
