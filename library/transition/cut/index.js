// A cut: no transition drawn. Given a meaning (contrast, link …), the cut keeps it, so the checks can read it.
export function apply({ means = '', why = '' } = {}) {
  if (!means) return null;
  if (!why) throw new Error(`a cut that means ${means} needs a why: what it tells the viewer`);
  return { kind: 'cut', means, why };
}
