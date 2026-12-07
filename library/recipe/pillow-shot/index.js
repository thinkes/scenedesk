import { apply as hold } from '../../camera/hold-breathe/index.js';
import { apply as mist } from '../../atmosphere/mist-drift/index.js';

export function apply({ seconds }, ctx) {
  return {
    why: 'a breath after a weighty point',
    shots: [{ part: 'pillow', size: 'wide', angle: 'eye', seconds, camera: hold({ push: 0.012 }, ctx), atmosphere: mist({ density: 0.5, wind: 10 }, ctx), why: 'an empty landscape: nothing new, time to feel' }],
    sound: { voice: 'none', bed: 'only the bed' },
  };
}
