// s12 frontier again (z18): the first shot's view at dusk, with no one in it now but the old man, looking out toward
// the wall. In the sky where the saying was written at the start, the book's own words are written in, one column
// as each phrase is spoken, right to left: 福之为祸, 祸之为福, 化不可极, 深不可测; then the source, and the seal
// 焉知非福 finishes the inscription that stopped at three dots.
import { frontier, home, inscription, oldMan } from './land.js';

export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const s = k.safe;
  frontier(f);
  home(f);
  oldMan(f, { x: w * 0.3, y: h * 0.885, h: h * 0.21, facing: 1, pose: 'stand' });
  const size = Math.round(s.h * 0.088);
  const top = s.y + s.h * 0.04;
  const small = Math.round(size * 0.42);
  const { last } = inscription(f, {
    size, top, right: s.x + s.w * 0.97, key: 'huainanzi',
    columns: [
      { text: '福之为祸', p: f.between('z18@福之为祸', 'z18@福之为祸.end+0.4') },
      { text: '祸之为福', p: f.between('z18@祸之为福', 'z18@祸之为福.end+0.4') },
      { text: '化不可极', p: f.between('z18@化不可极', 'z18@化不可极.end+0.4') },
      { text: '深不可测', p: f.between('z18@深不可测', 'z18@深不可测.end+0.4') },
      { text: '录淮南子语', size: small, role: 'label', p: f.between('z18@深不可测.end', 'z18@深不可测.end+0.7') },
    ],
  });
  const seal = Math.round(size * 0.7);
  k.mark('seal', { x: last.x, y: last.foot + seal * 0.85, size: seal, text: '焉知非福', key: 'seal', p: f.between('z18.end+0.5', 'z18.end+1.3') });
}
