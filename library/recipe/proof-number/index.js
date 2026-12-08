import { apply as hold } from '../../camera/hold-breathe/index.js';

export function apply({ value, basis }, ctx) {
  const dur = ctx.dur ?? 4;
  return {
    why: 'one number the viewer can keep, with where it comes from',
    shots: [{
      part: 'number', size: 'medium', angle: 'eye', seconds: dur, camera: hold({ push: 0.01 }, ctx),
      light: [{ at: ctx.from, exposure: -0.2, why: 'a quiet frame, so the number is all there is' }],
      text: { role: 'title', text: value, reveal: 'count' },
      label: { role: 'label', text: basis || 'its basis: the test, the source, the date', why: 'a claim shows its basis' },
      sound: 'tap', why: 'the number counts up to its value, then holds with its basis under it',
    }],
  };
}
