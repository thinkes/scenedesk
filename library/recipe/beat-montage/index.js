import { apply as hold } from '../../camera/hold-breathe/index.js';

export function apply({ bpm, beats, shots }, ctx) {
  const beat = 60 / bpm;
  const list = [];
  let start = 0;
  for (let i = 0; i < shots; i++) {
    // the last shot holds twice as long: the run ends, it does not stop
    const n = i === shots - 1 ? beats * 2 : beats;
    const seconds = Math.round(n * beat * 1000) / 1000;
    const c = { ...ctx, from: ctx.at(start), to: ctx.at(start + seconds), dur: seconds, at: (dt) => ctx.at(start + dt) };
    list.push({ part: `b${i + 1}`, size: ['wide', 'close', 'medium'][i % 3], angle: 'eye', seconds, transition: null, camera: hold({ push: 0.012 }, c), why: `${n} beat${n > 1 ? 's' : ''} on the grid: ${i === shots - 1 ? 'the run comes to rest' : `step ${i + 1} of the run`}` });
    start += seconds;
  }
  return {
    why: 'energy with an order: every cut on a beat',
    shots: list,
    needs: list.map((s) => ({ part: s.part, picture: 'one picture per shot, each a different size from the last' })),
    sound: { music: `${bpm} beats a minute; build the timeline on its grid (scenedesk timeline --bpm ${bpm})` },
  };
}
