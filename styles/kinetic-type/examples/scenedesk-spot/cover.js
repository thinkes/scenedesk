// The cover: the proposition, and the name.
import { defineCover } from '/@scenedesk/engine/runtime/cover.js';
import { kineticType } from '/@scenedesk/styles/kinetic-type/engine/index.js';

defineCover({
  style: kineticType(),
  draw(k) {
    const { w, h } = k.size;
    const s = k.safe;
    k.headline({ key: 'c-head', text: 'ONE SENTENCE IN.', sub: 'A FINISHED FILM OUT.', x: w / 2, y: s.y + s.h * 0.36, size: h * 0.12, accent: 'accent' });
    k.pill({ key: 'c-pill', text: 'SCENEDESK', x: w / 2, y: s.y + s.h * 0.78 });
  },
});
