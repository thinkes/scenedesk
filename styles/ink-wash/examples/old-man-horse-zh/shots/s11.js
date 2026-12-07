// s11 chain (z17): the relationship map of the whole story, built on the words: 失马 → 骏马 → 断腿 → 保命, each node a
// brush circle with a small picture of its moment inside.
import { relationMap } from '/@scenedesk/techniques/relation-map/index.js';

export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const r = Math.round(h * 0.085);
  const y = h * 0.44;
  const icon = {
    loss: (f, n) => k.horse({ key: 'icon-loss', x: n.x + n.r * 0.05, y: n.y + n.r * 0.45, h: n.r * 0.75, facing: 1, gait: 'gallop', t: 0.3, alpha: n.p }),
    gift: (f, n) => {
      k.horse({ key: 'icon-gift-a', x: n.x - n.r * 0.18, y: n.y + n.r * 0.45, h: n.r * 0.7, facing: -1, gait: 'stand', alpha: n.p });
      k.horse({ key: 'icon-gift-b', x: n.x + n.r * 0.25, y: n.y + n.r * 0.5, h: n.r * 0.6, facing: -1, gait: 'stand', tone: 0.7, alpha: n.p });
    },
    fall: (f, n) => k.figure({ key: 'icon-fall', x: n.x, y: n.y + n.r * 0.55, h: n.r * 1.1, pose: 'sit', staff: true, alpha: n.p }),
    life: (f, n) => {
      k.figure({ key: 'icon-life-a', x: n.x - n.r * 0.25, y: n.y + n.r * 0.62, h: n.r * 1.2, pose: 'stand', staff: true, beard: true, alpha: n.p });
      k.figure({ key: 'icon-life-b', x: n.x + n.r * 0.28, y: n.y + n.r * 0.62, h: n.r * 1.05, pose: 'stand', facing: -1, alpha: n.p });
    },
  };
  relationMap(k, f, {
    nodes: [
      { id: 'loss', x: w * 0.2, y, r, label: '失马', at: f.at('z17@失马'), draw: icon.loss },
      { id: 'gift', x: w * 0.4, y, r, label: '骏马', at: f.at('z17@骏马'), draw: icon.gift },
      { id: 'fall', x: w * 0.6, y, r, label: '断腿', at: f.at('z17@断腿'), draw: icon.fall },
      { id: 'life', x: w * 0.8, y, r, label: '保命', at: f.at('z17@保住'), draw: icon.life },
    ],
    edges: [{ from: 'loss', to: 'gift' }, { from: 'gift', to: 'fall' }, { from: 'fall', to: 'life' }],
    labelSize: 54,
  });
}
