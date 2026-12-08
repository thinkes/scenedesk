import { apply as follow } from '../../camera/follow/index.js';
import { apply as hold } from '../../camera/hold-breathe/index.js';

const part = (ctx, start, seconds) => ({ ...ctx, from: ctx.at(start), to: ctx.at(start + seconds), dur: seconds, at: (dt) => ctx.at(start + dt) });

export function apply({ seconds }, ctx) {
  const pass = 3.5;
  const a = part(ctx, 0, seconds);
  const b = part(ctx, seconds, seconds);
  const c = part(ctx, seconds * 2, pass);
  return {
    why: 'two people who do not meet, and a viewer who sees both',
    shots: [
      { part: 'a', subject: 'a', size: 'medium', angle: 'eye', seconds, screenSide: 'left', facing: 'right', camera: follow({ dx: 80, dy: 0 }, a), why: 'the first, on the left, walking right' },
      { part: 'b', subject: 'b', size: 'medium', angle: 'eye', seconds, screenSide: 'right', facing: 'left', transition: null, camera: follow({ dx: -80, dy: 0 }, b), why: 'the second, on the right, walking left: toward the first, though neither knows' },
      { part: 'pass', size: 'wide', angle: 'eye', seconds: pass, transition: null, camera: hold({ push: 0.006 }, c), why: 'both in one frame as they pass, each keeping their side; then the place, empty, held' },
    ],
    sound: { music: 'holds one long note through the pass', bed: "the place's own sound" },
  };
}
