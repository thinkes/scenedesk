export function draw(f) {
  const n = Math.round(f.t * 24);
  f.kit.raw((ctx) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 50, 320, 80);
    for (let bit = 0; bit < 12; bit++) {
      ctx.fillStyle = (n >> bit) & 1 ? '#ffffff' : '#000000';
      ctx.fillRect(bit * (320 / 12) + 3, 60, 320 / 12 - 6, 60);
    }
  });
}
