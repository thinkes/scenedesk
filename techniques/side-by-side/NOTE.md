# Side by side

Two things on one sheet, divided by a dry brush stroke, so the eye compares them without being told to.

**When it helps.** A choice, a before and after, two opinions of one event (the neighbours' verdict against the
old man's "maybe"), two places or two scales. The viewer sees the difference before the narration names it.

**When it does not.** When the two sides are not comparable, when one side would be empty, or when the point is
a sequence (use a cut or the relationship map). Not for more than two things: the eye stops comparing at three.

**Inputs.**

- `left`, `right`: `{ title, draw(f, box) }`. `draw` paints into `box` (`{ x, y, w, h, p, side }`), revealing its
  content by `box.p`.
- `divider`: `'brush'` (default) or `'none'`.
- `reveal`: `'together'` (default) or `'left-first'`, which shows the left in the first half of `p` and the right
  in the second, so the comparison has a beat.
- `p`: how far the whole is revealed, 0 → 1. Pair it with `f.between(anchor, anchor)` on the words that compare.

**Example.**

```js
import { sideBySide } from '/@scenedesk/techniques/side-by-side/index.js';
export function draw(f) {
  sideBySide(f.kit, f, { reveal: 'left-first', p: f.between('l03', 'l03.end'),
    left: { title: 'They said', draw: (f, b) => f.kit.text('l', 'Bad luck', { x: b.x + b.w / 2, y: b.y + b.h / 2, size: 72, reveal: 'write', p: b.p }) },
    right: { title: 'He said', draw: (f, b) => f.kit.text('r', 'Maybe', { x: b.x + b.w / 2, y: b.y + b.h / 2, size: 72, reveal: 'write', p: b.p }) } });
}
```
