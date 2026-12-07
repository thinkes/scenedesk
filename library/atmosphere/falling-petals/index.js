export function apply({ item, density, wind }, ctx) {
  return [{ kind: 'petals', item, layers: [0.9, 1.3], keys: [{ at: ctx.from, density, wind, why: item === 'leaf' ? 'autumn leaves: something is ending' : 'petals: beauty that does not last' }] }];
}
