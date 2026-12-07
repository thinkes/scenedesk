// Pan along the page: the sketchnote sheet slides to its next part, 0.9 s by default. dir is the way the page
// moves (left: the camera goes to the right, as a reader does).
export function apply({ dur, means, why, dir }) {
  return { kind: 'pan-along', dur, means, dir, why: why || 'Along the same page to the next part of the notes.' };
}
