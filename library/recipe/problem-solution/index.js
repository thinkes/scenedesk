import { apply as hold } from '../../camera/hold-breathe/index.js';
import { apply as day } from '../../light/day/index.js';
import { apply as overcast } from '../../light/overcast/index.js';

const part = (ctx, start, seconds) => ({ ...ctx, from: ctx.at(start), to: ctx.at(start + seconds), dur: seconds, at: (dt) => ctx.at(start + dt) });

export function apply({ seconds }, ctx) {
  const compare = 3.5;
  const a = part(ctx, 0, seconds);
  const b = part(ctx, seconds, compare);
  return {
    why: 'the problem is felt, then the difference is seen',
    shots: [
      { part: 'problem', size: 'medium', angle: 'eye', seconds, camera: hold({ push: 0.015 }, a), light: overcast({}, a), why: 'the problem as the viewer lives it, in a flat, ordinary light' },
      { part: 'solution', size: 'wide', angle: 'eye', seconds: compare, technique: 'side-by-side', camera: hold({ push: 0.01 }, b), light: day({}, b), why: 'the same moment without the product and with it, side by side: the difference is seen, not claimed' },
    ],
  };
}
