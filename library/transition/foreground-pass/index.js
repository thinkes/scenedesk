// Foreground pass: the foreground-pass transition, 1 s by default.
export function apply({ dur, means, why }) {
  return { kind: 'foreground-pass', dur, means, why: why || "A bank of mist close to the camera crosses the frame and the cut hides behind it: a journey to another place, or time moving on, without a visible seam." };
}
