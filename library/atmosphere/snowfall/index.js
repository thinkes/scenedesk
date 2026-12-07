export function apply({ density, wind }, ctx) {
  return [{ kind: 'snow', layers: [0.8, 1.4, 2.2], keys: [{ at: ctx.from, density, wind, why: 'snow: it is winter, and cold' }] }];
}
