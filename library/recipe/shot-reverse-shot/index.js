import { apply as hold } from '../../camera/hold-breathe/index.js';

export function apply({ pairs, seconds }, ctx) {
  const shots = [];
  for (let i = 0; i < pairs * 2; i++) {
    const who = i % 2 === 0 ? 'a' : 'b';
    const round = Math.floor(i / 2);
    const c = { ...ctx, from: ctx.at(i * seconds), to: ctx.at((i + 1) * seconds), dur: seconds, at: (dt) => ctx.at(i * seconds + dt) };
    shots.push({
      part: `${who}${round + 1}`, subject: who, size: round === 0 ? 'medium' : 'close', angle: 'eye', seconds, transition: null,
      screenSide: who === 'a' ? 'left' : 'right', facing: who === 'a' ? 'right' : 'left', camera: hold({ push: 0.012 }, c),
      why: `${who === 'a' ? 'the first' : 'the second'} person, on the ${who === 'a' ? 'left looking right' : 'right looking left'}: the eyelines meet across the cut${round > 0 ? '; closer now, as it matters more' : ''}`,
    });
  }
  return {
    why: 'two people in one place, face to face across the cut; each side is its own camera setup, so give each its own scene in film.js',
    shots,
  };
}
