import { apply as hold } from '../../camera/hold-breathe/index.js';

export function apply({ n, highlight }, ctx) {
  return {
    why: 'a number the viewer can see',
    shots: [{ part: 'count', size: 'wide', angle: 'eye', technique: 'counting', techniqueParams: { n, highlight: Math.min(n, highlight) }, camera: hold({ push: 0.01 }, ctx), sound: 'tap', why: 'count the marks out, then colour the share' }],
  };
}
