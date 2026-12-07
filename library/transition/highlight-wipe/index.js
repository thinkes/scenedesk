// Highlighter wipe: a broad yellow stroke crosses the sketchnote page, 0.9 s by default.
export function apply({ dur, means, why }) {
  return { kind: 'highlight-wipe', dur, means, why: why || 'A highlighter stroke sweeps across: on the other side of it, the opposite.' };
}
