import { apply as out } from '../../camera/scale-out/index.js';
import { apply as dusk } from '../../light/dusk/index.js';

export function apply(_, ctx) {
  return {
    why: 'leave the story the way we came in, from far away',
    shots: [{ part: 'close', size: 'wide', angle: 'eye', camera: out({ push: 0.13 }, ctx), light: dusk({}, ctx), why: 'out to the whole, at the end of the day' }],
    sound: { music: 'resolve', bed: 'only the bed in the last seconds' },
  };
}
