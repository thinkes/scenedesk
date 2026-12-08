import { apply as hold } from '../../camera/hold-breathe/index.js';
import { apply as match } from '../../transition/match-cut/index.js';

const part = (ctx, start, seconds) => ({ ...ctx, from: ctx.at(start), to: ctx.at(start + seconds), dur: seconds, at: (dt) => ctx.at(start + dt) });

export function apply({ seconds }, ctx) {
  const a = part(ctx, 0, seconds);
  const b = part(ctx, seconds, seconds + 0.5);
  return {
    why: 'one place, then and now: what changed, and what did not',
    shots: [
      { part: 'then', size: 'wide', angle: 'eye', seconds, camera: hold({ push: 0.01 }, a), credit: 'the archive picture: its source and date on screen', why: 'the archive picture, credited, held long enough to take in' },
      { part: 'now', size: 'wide', angle: 'eye', seconds: seconds + 0.5, transition: match({ dur: 0.5, means: 'link', why: 'the same place, framed alike, years apart' }, b), camera: hold({ push: 0.01 }, b), credit: 'today’s picture: when and by whom', why: 'today, framed as the archive was: the eye finds the difference' },
    ],
  };
}
