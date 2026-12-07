// Page turn: the sketchnote page lifts and turns over to the next, 1.1 s by default.
export function apply({ dur, means, why }) {
  return { kind: 'page-turn', dur, means, why: why || 'The page turns over: the notes go on to a new chapter.' };
}
