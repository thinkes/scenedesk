# Sketchnote

The invariants of the style. What a film may change is in `style.json`; how to draw it is in `engine/`. Use it for
books and their ideas, methods and how-tos, talks, frameworks and mental models: anything a good listener would
summarise on one page of a notebook. For a person's choices and feelings, use [stick-figure](../stick-figure/STYLE.md);
for stories of the past, [ink wash](../ink-wash/STYLE.md).

## 1. Look

- A black fineliner on dot-grid paper. The grid belongs to the paper: it slides and scales with the camera, so a
  pan or a pull-out is always seen against it.
- The film is one page. Each shot is a part of it (a box, a list, a drawing); the last shot pulls back to show the
  whole page, which is the film's summary. Plan the page in the treatment before the shots: where each idea sits.
- Boxes are cards: a grey marker shadow down and to the right lifts them off the page. Containers have meanings:
  a **box** holds a fact, a **cloud** an idea or a problem, a **round** box a step, a **circle** a thing named, a
  **tag** a label, a **banner** a title.
- Lines are thin and even (a fineliner, not a marker). Fills are flat: the yellow highlighter, the grey shade, or a
  light wash of the accent.

## 2. Motion grammar

- The pen draws one thing at a time, as it is said: the outline of a box, then its shadow, then its words; a list
  item by item; an arrow from its tail. Draw it on, then leave it.
- The camera follows the pen. Inside a shot it rests on what is being drawn or travels slowly to the next part of
  the page (`scroll-stations`, at most a seventh of the frame a second). A long way across the page is a
  transition, not a pan.
- The ending pulls back over the whole page (`summary-pull`): a negative push shows the page smaller and the grid
  around it. Hold it long enough to read the headings: at least three seconds.
- Transitions carry a meaning (§6.14). **Page turn**: a new chapter, or time passing; the page lifts from the right
  and the next one is under it. **Pan along**: the next place on the same page, or a link (`dir`: left, right, up,
  down). **Highlighter wipe**: a contrast, or a new chapter; a broad yellow stroke crosses the page.
  **Zoom-through**: scale. **Foreground pass**: place or time. **Match cut**: link. A plain cut needs no reason.
- People are small and few: a star person (`kit.person`) stands for "someone", not for a character with feelings.

## 3. Typography

- One hand for every role: Caveat for Latin, LXGW WenKai for Chinese and Japanese. A film reads as one page written
  by one person.
- A title is lettering: written in with its grey shadow (role `title`); a banner carries the film's title and each
  chapter's. Labels are small, near what they name, never on top of a drawing.
- The highlighter goes under the one phrase that matters in a part of the page (`kit.mark('highlight')`, drawn
  before the words, multiplied so the words stay dark). One highlight a part, at most.
- Subtitles are on the `over` layer: ink with a paper halo, above the bottom of the safe area.
- Words and numbers are always drawn by code, never by an image generator.

## 4. Colour

- Ink (`ink` to `ink3`) for lines and words; `ink4` only for marks that are not read.
- One accent (teal, `accent`) for what the viewer must look at: the step that matters, the person who acts, the
  sticker on the conclusion. The highlighter (`highlight`) marks a phrase or warms a box; the grey (`shade`) is
  shadow and quiet fill. Three colours on one part of the page is the limit.

## 5. What the kit adds

On top of the shared kit ([technique.md](../../docs/technique.md)):

| Call | Draws |
|---|---|
| `kit.box({ key, x, y, w, h, kind, title, size, tint, shadow, p })` | a container (box, round, cloud, circle, tag); (x, y) its top-left; returns its inside |
| `kit.banner({ key, x, y, text, size, fill, p })` | a ribbon across a heading, centred on (x, y) |
| `kit.bullets({ key, x, y, items, size, gap, marker, p })` | a list written item by item; marker dot, check, arrow, number, star |
| `kit.number({ key, x, y, n, r, fill, p })` | a circled number |
| `kit.connect({ key, from, to, bend, dashed, p })` | an arrow between two points or two boxes |
| `kit.divider({ key, x, y, w, kind, p })` | a line, dots or a wave between parts of the page |
| `kit.person({ key, x, y, h, pose, mood, facing, tint, p })` | a star person standing on y; pose stand, cheer, point, wave, shrug |
| `kit.icon(name, { key, x, y, size, p, tint })` | 28 icons: bulb book gear target chat clock heart star magnifier key rocket mountain check cross question warning flag pencil calendar chart coin house globe cloud lightning trophy people idea |
| `kit.mark('highlight', { x, y, x2, h, p })`, `'star'`, `'seal'` | the highlighter band; a star; a starburst sticker with one or two words |

Every call needs a `key` (the line's wobble and its sound event are named by it). A container's `p` draws its
outline first (to 0.55), then its shadow and tint, then writes its title.

## 6. Image recipe

Most films need no generated picture. Use generated art only for an object or a scene the fineliner cannot draw,
and then `art/recipe.json`: a fineliner doodle on plain white, flat grey shading, one teal accent. Every prompt
avoids text, letters, numbers, signatures, watermarks, frames and borders, and a dot grid (the paper is the
style's). Cut-outs are generated on flat white and keyed to transparency. A picture with painterly texture or a
second accent colour does not belong: regenerate it.

## 7. Sound

The fineliner is quiet: a soft `brush` once for each thing drawn (a box, an icon, an arrow: not each stroke); a
list item and a counted mark are a `tap`; the sticker is a `seal`. A page turn is paper; a pan along the page and
a zoom are a breath of air; the highlighter wipe is one long marker stroke. Words being written are silent. Room
tone under everything, music bright and light (`music.mood`), no comic sounds and at most two stings in a film.

## 8. What to avoid

- A page with no plan: boxes scattered wherever the line was said. Lay the page out first; the summary at the end
  only works if the parts sit where they belong.
- Long pans across the page: use a transition. More than about two transitions a minute.
- Decoration that says nothing: icons for every noun, banners on every line, three highlights in one box.
- A person used as a character with a story: that is the stick-figure style.

## 9. Checks

The shared checks apply (framing, camera speed, transitions, sound sync, contrast, flashes). Two things are
specific to this style:

- Contrast is measured against the paper and the boxes' tints: a label in `ink4`, or white words on the
  highlighter, fail. Words on the accent (a banner, a sticker) are the paper's colour.
- The summary pull-out is a push below zero; the camera check reads it as a move, not a pan, and the framing
  check may list the page as small: that is the point of it, so say so in its `why`.

## 10. Example films

Read them only after your treatment is written (see docs/directing.md, "Comparing with the example").

- `examples/feynman-technique-en/`: *How to Know If You Actually Understand Something*, a 74-second narrated
  explainer in English for people who highlight books and still go blank when asked to explain. It opens on a bird
  you can name in every language and still not know, builds the four-step test on one page as it is said, and ends
  on Feynman's notebook of things he did not know and one blank page to try it on.

It was made in one-sentence mode: no person has watched or listened to it yet. It rebuilds from its folder with
`sh build.sh --offline`.
