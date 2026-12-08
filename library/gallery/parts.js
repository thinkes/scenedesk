// What every style's gallery art shares (styles/<style>/gallery.js): the query string of a preview shot, and what a
// recipe asks to be written, marked, counted or compared during it, drawn with whatever the style's kit has.
//   ?scene=scroll | a | b      the long view; the place a transition leaves; the place it arrives at
//   &size=wide | medium | close   how near the subject is (recipes)
//   &marks=circle,arrow,label,underline  marks on the subject; &mark=seal a seal on the answer
//   &title=<text>              a title written in; &technique=counting | side-by-side (&n, &highlight)
//   &side=left | right         which side the subject stands on (cross-cutting)
//   &part=<name>               the recipe's part this shot plays (a style may draw it its own way)
//   &from=<s>&to=<s>           the shot's time in the film, for what is written or marked during it
import { countGrid } from '/@scenedesk/techniques/counting/index.js';
import { sideBySide } from '/@scenedesk/techniques/side-by-side/index.js';

/** How much nearer each shot size brings the subject. */
export const SCALE = { wide: 1, medium: 1.9, close: 3.2 };

/** The preview shot's request, from its module's URL. */
export function request(url) {
  const q = new URL(url).searchParams;
  const from = Number(q.get('from') ?? 0);
  return {
    q,
    scene: q.get('scene') ?? 'scroll',
    size: q.get('size') ?? 'wide',
    scale: SCALE[q.get('size') ?? 'wide'] ?? 1,
    marks: (q.get('marks') ?? '').split(',').filter(Boolean),
    side: q.get('side'),
    part: q.get('part'),
    technique: q.get('technique'),
    from,
    to: Number(q.get('to') ?? from + 5),
  };
}

/** Where the subject stands: the share of the frame, moved to one side for a cross-cut. */
export function subjectAt(k, r, home) {
  const { w, h } = k.size;
  return { x: w * (r.side === 'left' ? 0.32 : r.side === 'right' ? 0.68 : home.x), y: h * home.y };
}

/** 0 → 1 between two shares of the shot, in film time (so marks go on being drawn while a recipe freezes the clock). */
export const during = (f, r) => (a, b) => {
  const t0 = r.from + a * (r.to - r.from);
  const t1 = r.from + b * (r.to - r.from);
  return Math.min(1, Math.max(0, (f.t - t0) / (t1 - t0)));
};

/** What a recipe asks to be written or marked: around a subject whose head is at `head`, `fh` tall. */
export function annotate(f, k, r, head, fh, { seal = 'OK' } = {}) {
  const { w, h } = k.size;
  const at = during(f, r);
  if (r.marks.includes('circle')) k.mark('circle', { key: 'circle', x: head.x, y: head.y, r: fh * 0.62, p: at(0.15, 0.4), color: k.tokens.accent });
  if (r.marks.includes('arrow')) k.mark('arrow', { key: 'arrow', x: head.x - fh * 1.9, y: head.y - fh * 0.9, x2: head.x - fh * 0.75, y2: head.y - fh * 0.2, p: at(0.35, 0.55) });
  if (r.marks.includes('label')) k.text('label', 'the detail', { x: head.x - fh * 2.3, y: head.y - fh * 1.15, size: Math.round(h * 0.06), role: 'label', align: 'center', reveal: 'write', p: at(0.5, 0.75) });
  if (r.marks.includes('underline')) k.mark('underline', { key: 'underline', x: head.x - fh * 1.2, y: head.y + fh * 0.85, x2: head.x + fh * 1.2, y2: head.y + fh * 0.85, p: at(0.2, 0.75) });
  const title = r.q.get('title');
  if (title) k.text('title', title, { x: w / 2, y: h * 0.28, size: Math.round(h * 0.11), role: 'title', align: 'center', reveal: 'write', p: at(0.1, 0.5) });
  if (r.q.get('mark') === 'seal') k.mark('seal', { key: 'seal', x: w * 0.82, y: h * 0.26, size: Math.round(h * 0.12), text: seal, p: at(0.3, 0.6) });
}

/** A recipe's technique, if it asks for one: true when it was drawn. `figure(f, box, which)` draws a side. */
export function technique(f, k, r, figure) {
  if (r.technique === 'counting') {
    const s = k.safe;
    const n = Number(r.q.get('n') ?? 10);
    const lit = Number(r.q.get('highlight') ?? Math.ceil(n / 2));
    countGrid(k, f, { n, cols: Math.min(5, n), highlight: lit, label: `${lit} in ${n}`, box: { x: s.x + s.w * 0.25, y: s.y + s.h * 0.12, w: s.w * 0.5, h: s.h * 0.5 }, p: f.between(r.from, r.from + (r.to - r.from) * 0.8) });
    return true;
  }
  if (r.technique === 'side-by-side') {
    const side = (title, which) => ({ title, draw: (ff, b) => figure(ff, b, which) });
    sideBySide(k, f, { left: side('before', 'before'), right: side('after', 'after'), reveal: 'left-first', p: f.between(r.from, r.from + (r.to - r.from) * 0.8) });
    return true;
  }
  return false;
}
