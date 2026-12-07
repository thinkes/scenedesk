// Paper fade: the paper-fade transition, 1.4 s by default.
export function apply({ dur, means, why }) {
  return { kind: 'paper-fade', dur, means, why: why || "The picture fades to bare paper, then the next comes up: a chapter break, a pause to breathe." };
}
