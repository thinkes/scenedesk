// Colour wash: a band of hatching crosses the coloured-pencil page, 1.1 s by default.
export function apply({ dur, means, why }) {
  return { kind: 'colour-wash', dur, means, why: why || 'A sweep of colour across the page: the season turns.' };
}
