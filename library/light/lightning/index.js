export function apply({ at, gain, double }, ctx) {
  return [
    { at: ctx.from, warmth: -0.4, exposure: -0.6, why: 'a storm: dark and cold' },
    { at: ctx.at(at), flash: { gain, dur: 0.12, double }, why: 'lightning: the turn hits' },
  ];
}
