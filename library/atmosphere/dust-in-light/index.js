export function apply({ density }, ctx) {
  return [{ kind: 'dust', layers: [0.9, 1.2], keys: [{ at: ctx.from, density, wind: 6, why: 'dust in the light: an old, still place' }] }];
}
