import { apply as hold } from '../../camera/hold-breathe/index.js';

export function apply(_, ctx) {
  return {
    why: 'compare, then conclude',
    shots: [
      { part: 'compare', size: 'wide', angle: 'eye', technique: 'side-by-side', camera: hold({ push: 0.015 }, ctx), why: 'two views on one sheet, so the eye compares them' },
      { part: 'verdict', size: 'medium', angle: 'eye', transition: null, mark: 'seal', camera: hold({ push: 0.015 }, ctx), why: 'a hard cut to the answer, sealed' },
    ],
  };
}
