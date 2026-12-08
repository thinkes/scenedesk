import { apply as hold } from '../../camera/hold-breathe/index.js';
import { apply as settle } from '../../camera/settle-on/index.js';

/** One part of the recipe: `seconds` long, `start` seconds after the recipe begins. */
const part = (ctx, start, seconds) => ({ ...ctx, from: ctx.at(start), to: ctx.at(start + seconds), dur: seconds, at: (dt) => ctx.at(start + dt) });

export function apply({ hold: held }, ctx) {
  const tease = 2;
  const hero = Math.round((held + 1.2) * 1000) / 1000;
  const a = part(ctx, 0, tease);
  const b = part(ctx, tease, hero);
  const pool = (c, gain) => ({ x: c.subject.x, y: c.subject.y, r: c.size.h * 0.22, gain });
  return {
    why: 'the product is an event: found first, then seen whole',
    shots: [
      {
        part: 'tease', size: 'close', angle: 'low', seconds: tease, camera: hold({ push: 0.02 }, a),
        light: [{ at: a.from, exposure: -0.7, pools: [pool(a, 0.9)], why: 'only an edge of it is lit: the viewer leans in' }],
        why: 'a detail of the product in the dark, before it is named',
      },
      {
        part: 'hero', size: 'medium', angle: 'low', seconds: hero, camera: settle({ dx: -60, push: 0.04 }, b),
        light: [
          { at: b.from, exposure: -0.7, pools: [pool(b, 0.9)], why: 'still in the dark' },
          { at: b.at(0.9), exposure: 0, pools: [], ease: 'sine', why: 'the light comes up on the whole product' },
        ],
        why: `the product at its best, held ${held} s once it is lit, long enough to be looked at`,
      },
    ],
    sound: { music: 'gathers under the tease and opens as the light comes up', accent: 'one soft drum or swell on the reveal, never a riser' },
  };
}
