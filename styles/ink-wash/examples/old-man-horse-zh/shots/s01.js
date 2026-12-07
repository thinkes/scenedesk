// s01 frontier (z01–z04): the frontier at dusk, the old man by his hut, and in the sky the saying everyone knows,
// written in as it is spoken, like the inscription on a painting: 塞翁失马, 焉知非福. At "后半段" a third column
// begins and stops after three dots: the rest of the story, which few people tell. As the camera goes in toward the
// hut the inscription sinks into the mist, and at "跑了" the horse bolts for the wall.
import { ease, frontier, home, inscription, oldMan } from './land.js';

export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const s = k.safe;
  frontier(f);
  home(f);
  const fade = 1 - ease(f.between('z03', 'z03+1.6'));
  if (fade > 0) {
    const size = Math.round(s.h * 0.1);
    const { next } = inscription(f, {
      size, top: s.y + s.h * 0.04, right: s.x + s.w * 0.97, alpha: fade, key: 'saying',
      columns: [
        { text: '塞翁失马', p: f.between('z01@塞翁失马', 'z01@塞翁失马.end+0.4') },
        { text: '焉知非福', p: f.between('z01@焉知非福', 'z01@焉知非福.end+0.4') },
      ],
    });
    // the column that stops: three dots where the rest of the story should be
    for (let i = 0; i < 3; i++) {
      const p = f.between(`z02@后半段+${0.3 * i}`, `z02@后半段+${0.3 * i + 0.25}`);
      if (p > 0) k.mark('dot', { key: `rest-${i}`, x: next, y: s.y + s.h * 0.04 + size * (0.5 + 0.62 * i), r: size * 0.09, p, tone: 0.92 * fade });
    }
  }
  const go = ease(f.between('z04@跑了', 'z04.end+0.4'));
  const gone = f.between('z04.end', 'z04.end+0.4');
  k.horse({
    key: 'horse', x: w * (0.46 + 0.42 * go), y: h * (0.875 - 0.2 * go), h: h * (0.15 - 0.1 * go), facing: 1,
    gait: go > 0 ? 'gallop' : 'stand', t: f.lt, z: 1, tone: 0.9 - 0.45 * go, alpha: 1 - gone,
  });
  oldMan(f, { x: w * 0.3, y: h * 0.885, h: h * 0.21, facing: 1, pose: go > 0.15 ? 'point' : 'stand' });
}
