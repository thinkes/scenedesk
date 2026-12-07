export function draw(f) {
  const k = f.kit;
  const p = Math.min(1, f.lt / 0.8);
  k.stage({ wall: 'blush' });
  k.placard({ key: 's1-pl', label: 'CHAPTER I', value: 'THE GRAND LOBBY', y: k.safe.y + k.safe.h * 0.14, p });
  k.figure({ key: 's1-f', x: k.size.w / 2, y: k.size.h * 0.78, h: k.size.h * 0.44, p });
}
