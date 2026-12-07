import { apply as push } from '../../camera/establish-push/index.js';
import { apply as sink } from '../../camera/sink/index.js';
import { apply as through } from '../../transition/sink-through/index.js';
import { apply as day } from '../../light/day/index.js';

export function apply(_, ctx) {
  return {
    why: 'from the surface we know to the layer under it that explains it',
    shots: [
      { part: 'surface', size: 'wide', angle: 'eye', seconds: 3, camera: push({ push: 0.05, toward: 0.3, hold: 1 }, ctx), light: day({}, ctx), why: 'the familiar surface, whole' },
      { part: 'section', size: 'wide', angle: 'eye', seconds: 4, camera: sink({ dy: 120 }, ctx), transition: through({ dur: 1.2, means: 'place', why: 'under the surface' }), why: 'cut open: the camera sinks to the layer that matters' },
    ],
    sound: { foley: 'the pencil as each layer is outlined and coloured', bed: 'the surface bed fades to room tone under the ground' },
  };
}
