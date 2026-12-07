export function draw(f) {
  const k = f.kit;
  k.backdrop({ key: 's1-bg', t: f.lt });
  k.location({ key: 's1-loc', place: 'HIGHLAND RIDGE', coords: '27.81° N · 99.70° E', elevation: '3,280 M', p: f.between(0.2, 1.0) });
  k.chapterTitle({ key: 's1-ct', title: 'INTO THE LIGHT', sub: 'AUTUMN PASSAGE', p: f.between(0.4, 1.4) });
}
