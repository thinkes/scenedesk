export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  k.steps({ key: 's1-st', items: ['Capture', 'Edit', 'Publish'], active: 1, p: f.between(0.1, 0.7) });
  k.window({ key: 's1-w', title: 'workspace', rows: ['Select style', 'Sync narration', 'Render MP4'], activeRow: 1, p: f.between(0.2, 1.0) });
  k.cursor({ key: 's1-cur', from: [w * 0.22, h * 0.72], to: [w * 0.46, h * 0.5], p: f.between(0.8, 2.0) });
}
