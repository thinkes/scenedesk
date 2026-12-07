export function apply({ amount }, ctx) {
  return [{ at: ctx.from, vignette: amount, why: 'darker edges keep the eye in the middle' }];
}
