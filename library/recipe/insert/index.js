import { apply as hold } from '../../camera/hold-breathe/index.js';

const part = (ctx, start, seconds) => ({ ...ctx, from: ctx.at(start), to: ctx.at(start + seconds), dur: seconds, at: (dt) => ctx.at(start + dt) });

export function apply({ seconds }, ctx) {
  const around = 2;
  const a = part(ctx, 0, around);
  const b = part(ctx, around, seconds);
  const c = part(ctx, around + seconds, around);
  return {
    why: 'the detail that matters, seen as the character sees it',
    shots: [
      { part: 'person', size: 'medium', angle: 'eye', seconds: around, camera: hold({ push: 0.012 }, a), why: 'the person, and where they are looking' },
      { part: 'insert', subject: 'detail', size: 'close', angle: 'high', seconds, transition: null, camera: hold({ push: 0.02 }, b), why: 'the detail, held for a breath: what they see, or what they will not say' },
      { part: 'back', size: 'medium', angle: 'eye', seconds: around, transition: null, camera: hold({ push: 0.012 }, c), why: 'back to the person, who now carries what we saw' },
    ],
  };
}
