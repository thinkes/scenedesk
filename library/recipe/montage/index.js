import { apply as hold } from '../../camera/hold-breathe/index.js';

export function apply({ shots, seconds }, ctx) {
  const list = [];
  for (let i = 0; i < shots; i++) {
    const c = { ...ctx, from: ctx.at(i * seconds), to: ctx.at((i + 1) * seconds), dur: seconds, at: (dt) => ctx.at(i * seconds + dt) };
    list.push({ part: `m${i + 1}`, size: ['wide', 'medium', 'close'][i % 3], angle: 'eye', seconds, transition: null, camera: hold({ push: 0.012 }, c), why: `step ${i + 1} of the run` });
  }
  return { why: 'many moments in a short time', shots: list, needs: list.map((s) => ({ part: s.part, picture: 'one picture per shot' })) };
}
