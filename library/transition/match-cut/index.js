// Match cut: the match-cut transition, 0.5 s by default.
export function apply({ dur, means, why }) {
  return { kind: 'match-cut', dur, means, why: why || "A shape that is in both shots is held in the same place across the cut (a full moon becomes a clock face, a coin the sun): the two things are linked." };
}
