import { apply as pull } from '../../camera/summary-pull/index.js';

export function apply(_, ctx) {
  return {
    why: 'the film was one page of notes: end by showing all of it',
    shots: [{ part: 'summary', size: 'wide', angle: 'eye', camera: pull({ amount: 0.8, x: 0, y: 0, delay: 0.5, move: 2.8 }, ctx), mark: 'seal', why: 'the last part is written, then the whole page' }],
    sound: { music: 'resolve', bed: 'room tone under the pull; no new sound' },
  };
}
