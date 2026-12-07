// Shot 7 (l09): counting — 1 power stroke in 4, paired with the heavy flywheel storing momentum for the other 3.
import { countGrid } from '/@scenedesk/techniques/counting/index.js';

export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const s = k.safe;
  const u = h / 1080;
  countGrid(k, f, {
    n: 4, cols: 4, highlight: 1,
    label: '1 power stroke in 4',
    box: { x: s.x + s.w * 0.04, y: s.y + s.h * 0.24, w: s.w * 0.5, h: s.h * 0.36 },
    labelSize: h * 0.048,
    p: f.between(0.3, 3.6),
  });
  const m = k.machine({
    key: 's7-fw', x: w * 0.76, y: h * 0.54, scale: u * 2.2, yaw: -26, pitch: 26, p: f.between(1.4, 2.8),
    parts: [
      { id: 'wheel', kind: 'gear', size: { r: 88, h: 32, teeth: 18 }, rotate: [0, f.lt * 55, 0], tint: 'iron' },
      { id: 'hub', kind: 'cylinder', size: { r: 22, h: 64 }, tint: 'brass' },
    ],
  });
  k.callout({ key: 's7-c1', x: w * 0.76, y: h * 0.2, n: 1, text: 'heavy flywheel', to: m.of('wheel', [0, 18, 0]), p: f.between(3.2, 4.4) });
}
