import { apply as hold } from '../../camera/hold-breathe/index.js';

export function apply({ brand, line, action, hold: held }, ctx) {
  const settle = 1;
  return {
    why: 'the film ends on the brand and the one thing to do next',
    shots: [{
      part: 'lockup', size: 'medium', angle: 'eye', seconds: settle + held, camera: hold({ push: 0.005 }, { ...ctx, to: ctx.at(settle + held) }),
      text: { role: 'title', text: brand, reveal: 'set' },
      lines: [line, action].filter(Boolean),
      why: `the brand, its line and the action set in the first second, then held ${held} s on a quiet frame: long enough to read twice`,
    }],
    sound: { music: 'its last note lands as the lockup is set, and rings under the hold', bed: 'quiet', accent: 'none after the lockup' },
  };
}
