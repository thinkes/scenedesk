export function apply({ density, wind }, ctx) {
  return [{ kind: 'rain', layers: [0.9, 1.5, 2.5], keys: [{ at: ctx.from, density, wind, why: 'rain: the weather says what the people feel' }] }];
}
