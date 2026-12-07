export function apply({ gain, silhouette }, ctx) {
  return [{ at: ctx.from, warmth: 0.45, exposure: -0.3, back: { gain, width: 0.4, silhouette }, why: 'light behind: the subject becomes a shape against it' }];
}
