import { apply as fade } from '../../transition/paper-fade/index.js';

export function apply({ title }, ctx) {
  return {
    why: 'a chapter begins',
    shots: [{ part: 'title', size: 'wide', angle: 'eye', transition: fade({ dur: 1.4, means: 'chapter', why: 'a new chapter' }, ctx), text: { role: 'title', text: title, reveal: 'write' }, sound: 'paper', why: 'the chapter is named before it starts' }],
  };
}
