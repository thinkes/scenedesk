# Line-art cutaway

The invariants of the style. What a film may change is in `style.json`; how to draw it is in `engine/`. Use it for
how machines and devices work, engines, pumps and turbines, buildings and bridges, the inside of everyday objects,
and how energy, fluids and signals flow. For nature and the body, use [coloured pencil](../coloured-pencil/STYLE.md);
for an idea about people, [stick-figure](../stick-figure/STYLE.md).

## 1. Look

- Pale drafting paper ruled in a fine grid, a heavier line every fifth cell. The grid belongs to the paper and stays
  put under a camera move.
- Objects are clean technical line art: an even pen line in two weights (outlines heavy, inner edges light), flat
  pale fills of the material (`steel`, `brass`, `copper`, `plastic`, `glass`), lit softly from the upper left.
  No texture, no gradients, no wobble.
- An object is shown the way a handbook shows it: turned to a three-quarter view, then opened. A **cutaway** (a
  wedge cut out toward the viewer, its cut faces lined at 45°) shows the inside; an **exploded view** (the parts
  pulled apart along their axes) shows how it goes together; a **ghosted** part is seen through.
- One coloured **flow** is the story: air, fuel, water or current, traced through the machine with chevrons moving
  along it. Hot is the accent, cold is blue, current is amber. Never two flows of the same colour.

## 2. Motion grammar

- Draw, then open. A machine is drawn part by part (the pen sweeping across each one), its fills come in together,
  then it turns, cuts open or comes apart as the narration explains it. Put it back together when the explanation
  is over.
- The flow comes after the machine is understood: it is drawn along its path, then keeps moving.
- Callouts are numbered in the order the narration names the parts: the leader first, then the balloon, then the
  name. A dimension appears only when size matters, and its measure is checked like any fact.
- The camera moves like a draughtsman's eye: slow pushes onto a part, a slow pan along a drive train, a pull back
  to the whole assembly (`scale-in`, `scale-out`, `reveal-pull`). It rests while a part is being drawn.
- Transitions carry a meaning (§6.14). **Detail view**: scale: a dash-dot circle on the drawing (`kit.detail`)
  grows into the enlarged next drawing; give the shot's transition `at: [u, v]`, the circle's place as shares of
  the frame. **Scan line**: time, or a new chapter: a ruled line sweeps across and leaves the next drawing behind
  it. **Split**: a place within: the drawing opens along its middle and the next is inside it. **Zoom-through**:
  scale. **Match cut**: link (the same part in two machines). A plain cut needs no reason.
- Weather does not belong here. Dust in light, at most, in a workshop.

## 3. Typography

- Labels, callouts and dimensions are an engineering sans (Barlow Semi Condensed; LXGW WenKai for Chinese and
  Japanese). A label always has a leader to what it names; never letter on top of a part.
- Titles go in the drawing's title block (`kit.titleBlock`), at most one per chapter, with the sheet's number.
  Subtitles are on the `over` layer: ink with a halo of the paper's colour.
- Words and numbers are always drawn by code, never by an image generator.

## 4. Colour

- Materials name what a part is made of: `steel`, `iron`, `brass`, `copper`, `plastic`, `rubber`, `glass`, `wood`,
  `white`. Keep a machine to three materials or fewer.
- Flows: `flow` / `hot` (the accent), `cold`, `current`. `ink` to `ink3` for lines and words; `ink4` for what is not
  read; `grid` is the paper's.
- The accent is for the flow, the detail circle, a ring round a part and the tag (`seal`). Nothing else is orange.

## 5. What the kit adds

On top of the shared kit ([technique.md](../../docs/technique.md)); every call needs a `key`, and colours are tokens:

| Call | Draws |
|---|---|
| `kit.machine({ key, parts, x, y, yaw, pitch, scale, explode, cut, hidden, p })` | parts in 3D, turned, pulled apart (`explode` 0–1), cut open (`cut` 0–1); returns `{ at(p3), of(id, p3) }` → `{ x, y }` |
| `kit.callout({ key, x, y, n, text, to, end, align, p })` | a numbered balloon (or the words alone) with its leader to `to`, ending in a dot or an arrow |
| `kit.dimension({ key, from, to, text, offset, p })` | extension lines, a dimension line with arrowheads, its measure |
| `kit.flow({ key, path, t, color, width, speed, p })` | a coloured flow along a path, its chevrons moving with `t` |
| `kit.detail({ key, x, y, r, label, p })` | a dash-dot detail circle with its letter, the start of a detail view |
| `kit.spring({ key, from, to, coils, p })` | a coil spring between two points |
| `kit.titleBlock({ key, title, sub, n, p })` | the drawing's title block, in the safe area's top left unless placed |

A part is `{ id, kind, size, at, rotate, explode, cut, wall, ghost, tint, p }`: `kind` is `box` (`{ w, h, d }`),
`cylinder` (`{ r, h }`), `cone` (`{ r1, r2, h }`), `sphere` (`{ r }`) or `gear` (`{ r, h, teeth }`); cylinders stand
on the y axis (`rotate: [0, 0, 90]` lays one along x); `explode` is where it goes when pulled apart; `cut: true`
opens it when the machine's `cut` rises, `wall` makes it hollow; `ghost: true` shows it see-through. A part inside
a cut, hollow or ghosted one is drawn between that part's far faces and its near ones, so the walls hide it where
they stand in front of it. Hang callouts
and flows on `machine.of(id, point)`, so they follow the part as it turns or comes apart. Marks (`kit.mark`) are
the pen's: a circle, an underline, a cross and a tag (`seal`, a word in a double box) in the accent; an arrow, a
bracket and a dot in ink.

## 6. Image recipe

Code draws machines, parts, cutaways, flows and diagrams, at no cost. Generate only what the solids cannot build (a
hand, a person at work, an animal, a complex organic shape), with `art/recipe.json`: clean technical line
illustration, even ink lines of two weights, flat pale fills, a three-quarter view. Every prompt avoids text,
letters, numbers, signatures, watermarks, frames and borders. Cut-outs are generated on flat white and keyed to
transparency. A picture with soft shading, a photographic or 3D-rendered finish, or a sketchy hand does not belong:
regenerate it.

## 7. Sound

Restrained, like a workshop at rest: a soft pen (`brush`) once a part, a faint `tap` as words are written, an
`air` for the flow starting and for a detail view or a split, a `tap` for the scan line. Beds are room tone or the
machine's own hum from the sound pack; music `wonder`. No comic sounds, and at most two stings in a film.

## 8. What to avoid

- A machine with more parts than the narration names: every part drawn is a part explained.
- Cutting and exploding at once; open it one way, explain, then the other.
- Callouts on both sides of a part, crossing leaders, or more than six numbers in a frame.
- Turning a machine just to show off: turn it to show a face the narration needs.
- Invented measures: a dimension's number is a fact and needs a source.

## 9. Checks

The shared checks apply (framing, camera speed, transitions, sound sync, contrast, flashes). Specific to this
style:

- Words sit on the pale paper: `ink` to `ink2` reach 4.5:1; `ink3` only at a large size; never letter on a fill.
- The scan line and the split's lined edges are inside transitions; the flash check confirms neither flashes.
- The flow's chevrons move at most a few widths a second; a faster flow reads as a flicker.

## 10. Example films

Read them only after your treatment is written (see docs/directing.md, "Comparing with the example").

- `examples/four-stroke-en/`: *How One Spark Becomes Motion*, an 80-second narrated explainer in English for viewers
  who ride past engines every day. It opens on a puzzle (four trips of the piston, one of them makes power), cuts the
  cylinder open, runs the four strokes with the valves and their half-speed cams, gives the flywheel its job of
  carrying the other three, and closes the exploded parts back into steady rotation.

It was made in one-sentence mode: no person has watched or listened to it yet. It rebuilds from its folder with
`sh build.sh --offline`.
