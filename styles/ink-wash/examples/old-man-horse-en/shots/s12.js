// s12 frontier again (l16–l17): the first shot's view, returned to in spring. Where the old man stood alone by an
// empty paddock, father and son now sit together and two horses graze. At "the old man lost his horse" the
// story's name is written in, and the seal presses its four characters below it.
import { frontier, home, oldMan, son } from './land.js';

export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  frontier(f);
  home(f);
  k.horse({ key: 'wild', x: w * 0.6, y: h * 0.9, h: h * 0.15, facing: -1, gait: 'stand', t: f.lt, z: 1, tone: 0.95 });
  k.horse({ key: 'horse', x: w * 0.8, y: h * 0.87, h: h * 0.13, facing: 1, gait: 'stand', t: f.lt, z: 1.05, tone: 0.75 });
  oldMan(f, { x: w * 0.3, y: h * 0.885, h: h * 0.21, facing: 1, pose: 'sit' });
  son(f, { x: w * 0.38, y: h * 0.89, h: h * 0.19, facing: -1, pose: 'sit', staff: true });
  const title = f.between('l17@old', 'l17.end');
  k.text('title', 'The Old Man Lost His Horse', { x: w / 2, y: h * 0.2, size: 96, role: 'title', align: 'center', reveal: 'write', p: title });
  k.mark('seal', { x: w / 2, y: h * 0.32, size: 66, text: '塞翁失马', key: 'seal', p: f.between('l17.end', 'l17.end+0.8') });
}
