import { relationMap } from '/@scenedesk/techniques/relation-map/index.js';

export function draw(f) {
  const { w, h } = f.size;
  relationMap(f.kit, f, {
    nodes: [
      { id: 'a', x: w * 0.2, y: h * 0.45, label: 'Lost', at: 0, r: 30 },
      { id: 'b', x: w * 0.5, y: h * 0.45, label: 'Found', at: 0.8, r: 30 },
      { id: 'c', x: w * 0.8, y: h * 0.45, label: 'Spared', at: 1.6, r: 30 },
    ],
    edges: [{ from: 'a', to: 'b' }, { from: 'b', to: 'c' }],
  });
}
