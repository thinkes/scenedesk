export function apply(p) {
  return { kind: 'data-wipe', dur: p.dur, means: p.means, why: p.why || 'sweep cleanly into the next data act' };
}
