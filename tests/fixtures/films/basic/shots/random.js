// Breaks the rule on purpose: render(t) must not call Math.random.
export function draw(f) {
  Math.random();
  f.kit.wash({ x: 100, y: 100, w: 200, h: 200 });
}
