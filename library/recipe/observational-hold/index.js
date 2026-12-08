import { apply as hold } from '../../camera/hold-breathe/index.js';

export function apply({ seconds }, ctx) {
  const c = { ...ctx, to: ctx.at(seconds), dur: seconds };
  return {
    why: 'watch, and let the viewer find the meaning',
    shots: [{ part: 'watch', size: 'wide', angle: 'eye', seconds, camera: hold({ push: 0.006 }, c), why: `a held frame on what happens, ${seconds} s, longer than is comfortable` }],
    sound: { voice: 'none', music: 'none', bed: "the place's own sound, as it was" },
  };
}
