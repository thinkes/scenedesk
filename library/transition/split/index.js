// Split open: the drawing parts along its middle onto what is inside it, 1.1 s by default.
export function apply({ dur, means, why }) {
  return { kind: 'split', dur, means, why: why || 'Opened up: what is inside it.' };
}
