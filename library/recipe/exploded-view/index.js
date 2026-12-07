import { apply as settle } from '../../camera/settle-on/index.js';
import { apply as hold } from '../../camera/hold-breathe/index.js';
import { apply as out } from '../../camera/scale-out/index.js';
import { apply as day } from '../../light/day/index.js';

export function apply(_, ctx) {
  return {
    why: 'how it goes together: whole, apart with every part named, whole again',
    shots: [
      { part: 'whole', size: 'medium', angle: 'high', seconds: 3, camera: settle({ dx: -60, push: 0.04 }, ctx), light: day({}, ctx), why: 'the machine drawn whole, the way it is used' },
      { part: 'apart', size: 'medium', angle: 'high', seconds: 6, camera: hold({ push: 0.03 }, ctx), why: 'pulled apart along its axes; a callout for each part as it is named' },
      { part: 'together', size: 'wide', angle: 'high', seconds: 3, camera: out({ push: 0.08 }, ctx), why: 'put back together; the camera draws back to the whole' },
    ],
    sound: { foley: 'the pen once a part; a soft tap as each part comes away', bed: 'room tone', music: 'wonder, steady under the parts' },
  };
}
