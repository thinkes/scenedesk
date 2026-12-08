import { apply as hold } from '../../camera/hold-breathe/index.js';

export function apply({ seconds }, ctx) {
  const c = { ...ctx, to: ctx.at(seconds), dur: seconds };
  return {
    why: 'the meaning is in how the line is taken',
    shots: [{ part: 'reaction', size: 'close', angle: 'eye', seconds, camera: hold({ push: 0.02 }, c), why: `stay on the face of the one who hears it, ${seconds} s, and let the silence play` }],
    sound: { voice: 'none during the hold', music: 'out for the hold', bed: 'only the room' },
  };
}
