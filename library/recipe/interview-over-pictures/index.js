import { apply as hold } from '../../camera/hold-breathe/index.js';
import { apply as settle } from '../../camera/settle-on/index.js';

const part = (ctx, start, seconds) => ({ ...ctx, from: ctx.at(start), to: ctx.at(start + seconds), dur: seconds, at: (dt) => ctx.at(start + dt) });

export function apply({ seconds }, ctx) {
  const pictures = 3.5;
  const back = 2.5;
  const a = part(ctx, 0, seconds);
  const b = part(ctx, seconds, pictures);
  const c = part(ctx, seconds + pictures, back);
  return {
    why: "a person's own words first, then what they speak of",
    shots: [
      { part: 'speaker', subject: 'speaker', size: 'medium', angle: 'eye', seconds, screenSide: 'left', facing: 'right', camera: hold({ push: 0.01 }, a), lowerThird: { name: 'their name', role: 'who they are to this story' }, why: 'the person on a third, looking into the frame, named by a lower third' },
      { part: 'pictures', size: 'wide', angle: 'eye', seconds: pictures, transition: null, camera: settle({ dx: 80, push: 0.03 }, b), why: 'the pictures they speak of, while their voice runs on (an L cut)' },
      { part: 'back', subject: 'speaker', size: 'close', angle: 'eye', seconds: back, screenSide: 'left', facing: 'right', transition: null, camera: hold({ push: 0.012 }, c), why: 'back to them, closer, for the point that is theirs alone' },
    ],
    sound: { voice: "the speaker's own recording, synced (scenedesk media sync), runs under the pictures unbroken", music: 'low, or out, under their words' },
  };
}
