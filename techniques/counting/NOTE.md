# Counting and proportion

A quantity drawn so the viewer can see it: n marks appear one by one, k of them are toned with the style's
accent, then a label is written. "Nine in ten died" becomes ten marks, nine of them red.

**When it helps.** A proportion, a share, a survival rate, a vote, "one in a hundred": any number whose meaning is
its size against a whole. Small counts (up to about 100) read as marks; a percentage reads as 100.

**When it does not.** Exact large numbers (draw the number as text instead), trends over time (a line), or a
number that is not the point of the sentence. Never more than one count per shot.

**Inputs.**

- `n`, `cols`: how many, and how many in a row (default: a pleasing grid).
- `highlight`: how many get the accent colour (the last ones counted out stand together in a grid).
- `item`: `'dot'` (an ink dot, the default) or the name of an asset from `art/manifest.json`.
- `label`: the text written under the grid, such as `'9 / 10'` or `'十之九'`.
- `order`: `'reading'` (default) or `'scatter'` (keyed by the film's seed, never `Math.random`).
- `p`: items appear from 0 to 0.6, the accent from 0.6 to 0.8, the label from 0.8 to 1.

Each dot reports a `tap` sound event, which the ink-wash style plays as a soft dab.

**Example.**

```js
import { countGrid } from '/@scenedesk/techniques/counting/index.js';
export function draw(f) {
  f.kit.text('t', 'Nine in ten died', { x: f.size.w / 2, y: 120, size: 56, role: 'label' });
  countGrid(f.kit, f, { n: 10, cols: 5, highlight: 9, label: '9 / 10', p: f.between('l05', 'l05.end') });
}
```
