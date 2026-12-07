# The relationship map

Who and what are joined, and how: nodes (a figure, a place, a picture, or a circle with a label) appear at their
own moments, and brush arrows join them, each with an optional label at its middle.

**When it helps.** A chain of causes (the horse runs away → it brings a mare → the son rides it → he breaks a leg
→ he is spared the war), a family, an alliance, the routes between places. The map builds as the narration
names each link, so the viewer holds the whole chain at the end.

**When it does not.** Fewer than three nodes (use side by side or a cut), more than about seven (split it over
two shots), or when the relations have no direction and no names (a picture of the group says more).

**Inputs.**

- `nodes`: `[{ id, x, y, label, asset?, draw?, at, r? }]`. `at` is the shot's local second when the node appears;
  without an `asset` it is a brush circle, and `draw(f, { x, y, r, p })` may paint a small picture inside it.
- `edges`: `[{ from, to, label?, at }]`. An edge appears at its `at`, or when both of its nodes are there.
- `p`: holds the whole map back (default 1), so a shot can also reveal it with one number.
- Keep labels short: two to four words. Put nodes in the safe area with room for their labels below.

**Example.**

```js
import { relationMap } from '/@scenedesk/techniques/relation-map/index.js';
export function draw(f) {
  relationMap(f.kit, f, {
    nodes: [{ id: 'horse', x: 400, y: 400, label: 'Horse lost', at: f.at('l02') }, { id: 'mare', x: 960, y: 400, label: 'A mare comes', at: f.at('l04') }],
    edges: [{ from: 'horse', to: 'mare', label: 'then' }] });
}
```
