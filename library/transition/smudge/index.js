// Smudge: the coloured-pencil drawing is rubbed soft into the next, 1 s by default.
export function apply({ dur, means, why }) {
  return { kind: 'smudge', dur, means, why: why || 'One drawing rubbed into the next: this becomes that.' };
}
