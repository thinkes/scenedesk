export function apply({ density, x, y }, ctx) {
  const source = { x: x < 0 ? ctx.subject.x : x, y: y < 0 ? ctx.subject.y : y };
  return [{ kind: 'smoke', source, layers: [1], keys: [{ at: ctx.from, density, wind: 4, why: 'smoke rises: a still room, a held breath' }] }];
}
