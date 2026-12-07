import { apply as settle } from '../../camera/settle-on/index.js';
import { apply as hold } from '../../camera/hold-breathe/index.js';
import { apply as pool } from '../../light/focus-pool/index.js';

export function apply(_, ctx) {
  return {
    why: 'show the evidence, then show where in it the claim is',
    shots: [
      { part: 'record', size: 'medium', angle: 'top', seconds: 3, camera: settle({ dx: 0, push: 0.05 }, ctx), why: 'the record is laid on the table: what we are looking at' },
      { part: 'detail', size: 'medium', angle: 'top', seconds: 4, camera: hold({ push: 0.02 }, ctx), light: pool({ gain: 0.6, radius: 0.32, dim: -0.35 }, ctx), marks: ['circle', 'label'], why: 'the loupe goes down on the detail; its reference is pinned beside it' },
    ],
    sound: { foley: 'paper as the record is laid; a soft tap as the loupe is set down', music: 'holds still under the detail' },
  };
}
