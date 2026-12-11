# Evolution arena

The invariants of the style. What a film may change is in `style.json`; how to draw it is in `engine/`. Made for
versions side by side over time (`genre: commercial`, voiceless by default): models answering one prompt, products
across their generations, a piece of software or a graphics technique through its eras. For one product's claims, use
[kinetic type](../kinetic-type/STYLE.md); for numbers over time, [data chronicle](../data-chronicle/STYLE.md).

## 1. Look

- A dark stage (`paper`, obsidian with a faint aurora) holding two to four lanes of equal width, one per faction:
  a lab, a vendor, a line of products. No lane is wider, brighter or framed in gold.
- Each lane shows what its version really made: its own SVG, screenshot or recording, imported with its provenance
  (version, date, prompt, source: `scenedesk art import`, `scenedesk media import`). When an output cannot be had,
  leave the version out, or redraw it and keep a plain label on screen for as long as it shows ("an illustration
  redrawn in code, not model output"). A version released after the film is made is never shown.
- Inside a lane, only the artwork: no reticles, pointer lines, captions, badges or version pills over it. Names and
  dates live in two places outside the artwork: the milestone strip at the top and each lane's header above its
  viewport.
- Every generation must look different from the one before it, and every faction must keep its own signature. Leave
  out early versions that cannot be told apart: the first arena frame shows a clear difference.

## 2. Motion grammar

- Everything moves from the first frame to the last: live drawing, a running clip, a render in motion, at 30 fps
  (`fps` in `film.json`). Never a slide of still screenshots.
- Two acts. A cold open of about 4.8 s (`kit.coldOpen3D`): the premise on the left, a tilted window drawing the
  film's subject on the right. Then the arena, entered by a **portal-zoom** into that window (scale, chapter).
- All lanes advance together on a steady interval, 4.8 to 6.6 s a generation, with a longer hold (7 to 9 s) on the
  last. A step flips every header at once with a spring and a sheen, and wipes each viewport left to right. Never
  spotlight one lane at a time: the viewer compares, and comparing needs everything still together.
- Each generation step has a `step` mark in `timeline.json` (and the portal a `portal` mark), so the music rings on it.
- Transitions: portal-zoom into the arena and match cut (link); nothing else is needed.

## 3. Typography

- Barlow Semi Condensed for titles and headers; LXGW WenKai for Chinese and Japanese; Courier Prime for the prompt
  and the code window.
- A lane header has two lines and is read on a phone: `Faction · YYYY.MM` at 22 to 24 px, the version in bold at
  40 to 44 px (at 1080 p).
- No score, no rank, no "winner": the film shows, the viewer judges. A number on screen (a benchmark score) names its
  source in the frame.
- Words and numbers are always drawn by code, never by an image generator.

## 4. Colour

- Ivory type (`ink`) on obsidian; greys (`ink2`, `ink3`) for dates and the strip.
- One balanced accent per lane, in faction order: `teal`, `amber`, `sky`, `violet`. They are equal in lightness, so
  none reads as the favourite; a brand's own colour may replace its lane's if its contrast holds.

## 5. Image recipe

- The outputs are imported, never generated to pass for a version's work (see Look). Live drawings in code are
  welcome when the subject is drawable (a chart, an animation, an SVG), and labelled as redrawn.
- `art/recipe.json` is for the cold open's backdrop only; every prompt avoids text, letters, numbers, logos and
  watermarks.
- Names of labs and products the film is about are allowed by declaring them (`checks.credits.allow` in
  `film.json`), so the watermark check does not flag the film's own subjects.

## 6. Sound

- No bed: silence is the floor (`sound.bed: null`). The music is `chrono-pulse`, which rings a crystalline chime on
  each `step` mark; a sub whoosh carries the portal-zoom. At most two stings, no comic sounds.
- Voiceless by default: the headers carry the facts. Narration only when asked for.

## 7. The kit and techniques

On top of the shared kit ([technique.md](../../docs/technique.md)):

| Call | Draws |
|---|---|
| `kit.coldOpen3D({ t, p, eyebrow, titleTop, titleAccent, subtitle, factions, windowTitle, windowBadge, prompt, drawPreview })` | the split cold open: premise and faction pills on the left, a tilted window running `drawPreview(ctx, box, p, t)` on the right |
| `kit.timelineBar({ title, startLabel, endLabel, total, active, accent })` | the milestone strip at the top: evenly spaced dots, the current one lit |
| `kit.arenaLanes({ lanes, t, genIndex, prevGenIndex, stepP, drawLane })` | the lanes: headers that flip together on a step, viewports wiped left to right, `drawLane` drawing each |

Lanes come from a data module (`shots/chronicle.js`): each faction's `name`, `color` and `generations` (`version`,
`date`), with the step interval. The shared side-by-side technique is this style's grammar; counting fits a lane that
shows a measured quantity.

## 8. What to avoid

- A drawing made to pass for a version's output, or a version that did not exist yet.
- Scores, crowns, "best" badges, a lane larger or brighter than the others.
- Anything drawn over the artwork; captions in the viewport.
- Lanes flipping out of step, or one lane dimmed while another plays.
- Room tone, wind or any noise bed under the score.

## 9. Checks

The shared checks apply with the genre's limits ([genres.md](../../docs/genres.md#at-a-glance)). In this style they
bite here:

- Credits and watermarks: a name of a lab or product on screen fails unless the film declares it (`credits`).
- A redrawn lane's label is not checked by a tool (`reconstruction` covers generated pictures in factual films):
  look for it in every still you take.
- Reading time: headers stay readable through each generation (`reading`); contrast of dates against the stage
  (`contrast`).
- Flashes: the sheen and the portal's blur stay under three flashes a second (`flashes`).
- Before the final render, look at the cold open, the middle of the portal-zoom, the first arena frame, a flip and
  the last generation (`scenedesk still`), and write what they show in the director's notes.

## 10. Example films

Read them only after your treatment is written (see docs/directing.md, "Comparing with the example").

- `examples/svg-chronicle-en/`: *SVG Benchmark Chronicle*, 36 seconds, voiceless, in English: three labs answer one
  prompt (an SVG of a pelican riding a bicycle) across six eras from 2024 to 2026, flipping together every 4.8 s. The
  pelicans are drawn by scenedesk in code to show the style at work, and say so on screen from the first frame to
  the last; the headers name released models at their release months, with sources in the treatment.

It was made in one-sentence mode: no person has watched it yet. It rebuilds from its folder with
`sh build.sh --offline`.
