import { apply as hold } from '../../camera/hold-breathe/index.js';
import { apply as settle } from '../../camera/settle-on/index.js';

const part = (ctx, start, seconds) => ({ ...ctx, from: ctx.at(start), to: ctx.at(start + seconds), dur: seconds, at: (dt) => ctx.at(start + dt) });

export function apply({ seconds }, ctx) {
  const find = 2.5;
  const a = part(ctx, 0, find);
  const b = part(ctx, find, seconds);
  return {
    why: 'the viewer reads the source with us, and can check it',
    shots: [
      { part: 'document', size: 'medium', angle: 'high', seconds: find, camera: settle({ dx: -80, push: 0.04 }, a), credit: 'the document: its archive and date on screen', why: 'the whole document first, found and named' },
      { part: 'line', size: 'close', angle: 'high', seconds, transition: null, camera: hold({ push: 0.015 }, b), marks: ['underline'], why: 'the line being read, underlined as it is spoken, word for word' },
    ],
    sound: { voice: 'the line read word for word, by the narrator or in the writer’s own recording', foley: 'paper as the document is laid down' },
  };
}
