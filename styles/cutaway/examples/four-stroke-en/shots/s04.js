// Shot 4 (l05–l06): Stroke 3 (Power) spark & hot expansion driving piston down, then Stroke 4 (Exhaust) hot gas pushed out.
export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const u = h / 1080;
  // first half (~0–8.0 s, l05): power stroke down; second half (~8.0–14.8 s, l06): exhaust stroke up
  const exhaust = f.lt >= 8.0;
  const phase = exhaust ? Math.min(1, (f.lt - 8.0) / 4.2) : Math.min(1, f.lt / 4.8);
  const py = exhaust ? -36 + phase * 76 : 40 - phase * 76;
  const m = k.machine({
    key: 's4-eng', x: w * 0.48, y: h * 0.58, scale: u * 2.6, yaw: -28, pitch: 20, cut: 1, hidden: true,
    parts: [
      { id: 'cyl', kind: 'cylinder', size: { r: 72, h: 170 }, wall: 11, cut: true, tint: 'steel' },
      { id: 'piston', kind: 'cylinder', size: { r: 58, h: 34 }, at: [0, py, 0], tint: 'brass' },
      { id: 'plug', kind: 'cylinder', size: { r: 10, h: 34 }, at: [0, 96, 0], tint: 'copper' },
      { id: 'out', kind: 'cylinder', size: { r: 18, h: 80 }, at: [102, 56, 0], rotate: [0, 0, 90], tint: 'copper' },
    ],
  });
  const top = m.of('cyl', [0, 74, 0]);
  const mid = m.of('cyl', [0, py + 24, 0]);
  const exit = m.of('out', [0, -44, 0]);
  if (!exhaust) {
    k.flow({ key: 's4-spark', path: [[top.x, top.y - h * 0.08], [top.x, top.y]], t: f.lt, color: 'current', p: f.between(1.4, 2.4) });
    k.flow({ key: 's4-pwr', path: [[top.x, top.y], [mid.x, mid.y]], t: f.lt, color: 'hot', p: f.between(2.2, 3.6) });
    k.callout({ key: 's4-c1', x: w * 0.75, y: h * 0.26, n: 1, text: 'spark plug', to: m.of('plug', [10, 0, 0]), p: f.between(1.6, 2.8) });
    k.callout({ key: 's4-c2', x: w * 0.75, y: h * 0.56, n: 2, text: 'power stroke', to: mid, p: f.between(3.4, 4.6) });
  } else {
    k.flow({ key: 's4-exh', path: [[mid.x, mid.y], [m.of('cyl', [30, 56, 0]).x, m.of('cyl', [30, 56, 0]).y], [exit.x, exit.y]], t: f.lt, color: 'hot', p: f.between(8.4, 9.8) });
    k.callout({ key: 's4-c3', x: w * 0.75, y: h * 0.34, n: 3, text: 'hot exhaust out', to: exit, p: f.between(9.0, 10.4) });
  }
}
