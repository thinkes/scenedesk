import { apply as establish } from '../../camera/establish-push/index.js';
import { apply as dawn } from '../../light/dawn/index.js';

export function apply({ dawn: early }, ctx) {
  return {
    why: 'arrive in the world before the story starts',
    shots: [{ part: 'establish', size: 'wide', angle: 'eye', camera: establish({ push: 0.08, toward: 0.3, hold: 0.8 }, ctx), light: early ? dawn({ rise: true }, ctx) : undefined, why: 'the whole place, then in toward the story' }],
    sound: { bed: 'fade in over the first two seconds' },
  };
}
