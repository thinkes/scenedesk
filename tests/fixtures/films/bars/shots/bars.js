export const PATCHES = [
  ['white', [255, 255, 255]], ['black', [0, 0, 0]], ['grey', [128, 128, 128]], ['paper', [239, 232, 218]],
  ['ink', [27, 26, 23]], ['red', [255, 0, 0]], ['green', [0, 255, 0]], ['blue', [0, 0, 255]],
];
export function draw(f) {
  f.kit.raw((ctx) => {
    PATCHES.forEach(([, [r, g, b]], i) => {
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(i * 40, 0, 40, 180);
    });
  });
}
