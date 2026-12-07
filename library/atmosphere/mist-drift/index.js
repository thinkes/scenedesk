export function apply({ density, wind }, ctx) {
  return [{ kind: 'mist', layers: [1.6, 2.6], keys: [{ at: ctx.from, density, wind, why: 'mist between the ranges: distance and quiet' }] }];
}
