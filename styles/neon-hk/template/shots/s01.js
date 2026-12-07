export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  k.bokeh({ key: 's1-bk', count: 18, t: f.lt });
  k.silhouette({ key: 's1-p', kind: 'person', x: w * 0.48, y: h * 0.82, h: h * 0.42, t: f.lt });
  k.neonSign({ key: 's1-n', x: w * 0.76, y: h * 0.36, text: 'MIDNIGHT', color: 'crimson', t: f.lt, p: f.between(0.4, 1.4) });
  k.timestamp({ key: 's1-ts', date: '1994.05.01', time: '23:58', place: 'KOWLOON', p: f.between(0.2, 1.0) });
  k.occlusion({ kind: 'doorframe', side: 'left', alpha: 0.7 });
}
