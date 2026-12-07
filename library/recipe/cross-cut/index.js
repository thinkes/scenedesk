import { apply as day } from '../../light/day/index.js';
import { apply as lamp } from '../../light/night-lamp/index.js';

export function apply({ pairs, seconds }, ctx) {
  const shots = [];
  for (let i = 0; i < pairs * 2; i++) {
    const side = i % 2 === 0 ? 'a' : 'b';
    const c = { ...ctx, from: ctx.at(i * seconds), dur: seconds, at: (dt) => ctx.at(i * seconds + dt) };
    shots.push({ part: `${side}${Math.floor(i / 2) + 1}`, line: side, size: 'medium', angle: 'eye', seconds, screenSide: side === 'a' ? 'left' : 'right', transition: null, light: side === 'a' ? day({}, c) : lamp({ gain: 1, radius: 0.35 }, c), why: side === 'a' ? 'the first line of action, on the left, in daylight' : 'the second, on the right, by lamplight' });
  }
  return { why: 'two lines of action, side by side in time', shots };
}
