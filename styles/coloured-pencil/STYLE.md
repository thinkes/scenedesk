# Coloured pencil

The invariants of the style. What a film may change is in `style.json`; how to draw it is in `engine/`. Use it for
nature and how it works, animals and plants, the human body, the Earth and its water, life too small to see. For
how machines work, use the line-art [cutaway](../cutaway/STYLE.md); for an idea about people, [stick-figure](../stick-figure/STYLE.md).

## 1. Look

- Cream drawing paper with a tooth. Pigment catches on the tooth's peaks and skips its valleys, so every line and
  every patch of colour is grainy; the grain belongs to the paper and stays put under a camera move.
- A drawing is made the way a naturalist makes one: a graphite outline first, then colour laid in hatching, one
  thing at a time, as the narration names it. Uncoloured is not yet explained; coloured is understood.
- Worlds are cut open: the ground with its layers and roots, the sea in section, the body under the skin, a cell
  sliced through. A cross-section is the style's establishing shot.
- Colour is the colour of the thing (leaf green, earth brown, water blue, blood red), in soft natural tones. The
  accent (vermilion) is for the pencil's own marks: the ring round a part, an arrow, a cycle.

## 2. Motion grammar

- Outline, then colour. A plant grows from its seed (`grow`), its roots spreading below as the stem rises; a
  cross-section is outlined, then coloured layer by layer, each label written as its layer fills.
- The camera sinks: down through the layers of the ground, into the sea, under the skin (`sink`, `scale-in`). It
  moves slowly and rests on what is being coloured.
- Transitions carry a meaning (§6.14). **Sink**: the layer below, or a smaller scale: this picture rises out of the
  frame and the one under it comes up. **Colour wash**: time passing, or a new chapter: a slanted band of hatching
  crosses the page. **Smudge**: time, or a link: the drawing is rubbed soft as the next comes up through it.
  **Zoom-through**: scale. **Foreground pass**: place or time. **Match cut**: link. A plain cut needs no reason.
- Weather belongs here (rain, snow, mist, leaves, dust), drawn as pencil marks: always with a reason in its first
  key, and never more than one kind in a shot.
- Light is daylight and the seasons: dawn, day, dusk, overcast, a pool of light on what matters.

## 3. Typography

- Labels are a naturalist's hand (Patrick Hand; LXGW WenKai for Chinese and Japanese), each with a leader line to
  what it names, ending in a dot (`kit.note`). Never write on top of a drawing.
- Titles are the same hand, larger, at most one per chapter. Subtitles are on the `over` layer: graphite with a
  halo of the paper's colour.
- Words and numbers are always drawn by code, never by an image generator.

## 4. Colour

- The palette names things, not moods: `leaf`, `moss`, `water`, `sky`, `mist`, `earth`, `bark`, `sand`, `rock`,
  `magma`, `sun`, `ochre`, `petal`, `flesh`, `blood`, `violet`. Use the thing's own colour.
- Graphite (`ink` to `ink3`) for outlines and words; `ink4` for snow and for marks that are not read.
- `accent` for the pencil's marks; `wash` for the colour-wash transition. Do not colour what has not been named.

## 5. What the kit adds

On top of the shared kit ([technique.md](../../docs/technique.md)); every call needs a `key`, and colours are tokens:

| Call | Draws |
|---|---|
| `kit.colour({ key, shape, color, angle, gap, p, cross })` | hatching in a shape: points, `{ x, y, rx, ry }` or `{ x, y, w, h }` |
| `kit.strata({ key, x, y, w, h, layers, p, labels })` | a cross-section; layers `[{ h, color, label, texture }]`, texture rock, soil, sand, water, magma, cells |
| `kit.plant({ key, x, y, h, kind, grow, roots })` | a sprout, a flower or a tree growing from (x, y), its roots below |
| `kit.leaf({ key, x, y, size, angle, color, p })` | a leaf, its veins, its colour |
| `kit.cell({ key, x, y, r, kind, p })` | an animal or a plant cell, cut open |
| `kit.cycle({ key, x, y, r, n, p })` | arrows chasing round a circle: a cycle |
| `kit.note({ key, x, y, text, to, align, p })` | a label with its leader line to `to` |
| `kit.stipple({ key, x, y, w, h, n, r, color, p })` | keyed dots: grains, seeds, molecules |
| `kit.sun`, `kit.cloud({ rain })`, `kit.water({ t })` | the sky and the sea |

`p` outlines first and colours after; `grow` raises a plant. Marks (`kit.mark`) are pencil: a circle, an underline,
a cross and a seal (a round coloured label) in the accent; an arrow and a bracket in graphite.

## 6. Image recipe

Code draws the cross-sections, plants, cells and diagrams. Generate an animal, an organ or a scene the code cannot
draw, with `art/recipe.json`: a naturalist's coloured-pencil drawing, a graphite outline and visible hatching on
cream paper, soft natural colours. Every prompt avoids text, letters, numbers, signatures, watermarks, frames and
borders. Cut-outs are generated on flat white and keyed to transparency. A picture with smooth gradients, a
photographic finish or neon colour does not belong: regenerate it.

## 7. Sound

The pencil is quiet: a soft `brush` once for each thing outlined, a faint scratch of paper (`colour`) as a patch
is coloured, a `tap` for counted dots. When a count or an arrow carries the moment, what is drawn beside it stays
quiet (`sound: null` on a plant, leaf, patch or stipple). Beds come from the weather (rain, wind) or room tone; music calm
(`music.mood`). The body's own sounds (a heartbeat, breath) belong here, from the sound pack. No comic sounds and
at most two stings in a film.

## 8. What to avoid

- Colouring everything at once: the colour is the explanation, so it comes when the narration names the thing.
- A cross-section with more than five layers, or labels on both sides.
- Cute faces on animals and cells; the style observes, it does not cartoon.
- Sinking further than the film explains: one level down a minute is plenty.

## 9. Checks

The shared checks apply (framing, camera speed, transitions, sound sync, contrast, flashes). Specific to this
style:

- The paper's grain lightens every mark a little: labels must still reach 4.5:1 against the paper; graphite
  (`ink`, `ink2`) does, `ink3` only at a large size.
- A colour-wash band and the smudge's blur are inside transitions; the flash check confirms neither flashes.

## 10. Example films

Read them only after your treatment is written (see docs/directing.md, "Comparing with the example").

- `examples/wood-wide-web-en/`: *What Happens Under a Forest Floor*, a 79-second narrated explainer in English for
  viewers who walk past trees every day. It opens on a fir sapling in deep shade that should starve and does not,
  opens the soil in coloured layers to the fungal threads around the roots, follows sugar one way and water and
  minerals the other, and returns to the whole forest: half of it is under your boots.

It was made in one-sentence mode: no person has watched or listened to it yet. It rebuilds from its folder with
`sh build.sh --offline`.
