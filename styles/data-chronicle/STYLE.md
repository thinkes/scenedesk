# Data chronicle

The invariants of the style. What a film may change is in `style.json`; how to draw it is in `engine/`. Made for
numbers over time: a ranking that changes hands, places or companies racing, a share of a whole that shifts, two
measures moving together. It serves a voiceless commercial spot (`genre: commercial`) and a documentary told from a
dataset. For one number or one claim, use [kinetic type](../kinetic-type/STYLE.md).

## 1. Look

- A dark terminal stage (`paper`, a navy obsidian) with a faint grid (`grid`). The data is the only thing lit.
- One chart a shot: a race of bars, the ribbons of the ranks, a field of bubbles or a stream of shares. The year
  stands large and pale in a corner, the total under it; the unit and the source are always on screen at the bottom.
- Colour says which group a thing belongs to (a region, a sector), never decoration: members of one group share its
  colour, the legend names the groups, and a gold line is kept for the milestone.
- Depth is shallow (`depth.haze` 0.06) and the camera is a tripod (`depth.maxPush` 0.08): the data moves, the frame
  does not.

## 2. Motion grammar

- The year is the clock. `kit.series.pacedYear` turns a shot's progress into the year: steady through the decades,
  easing out of the first year and into the last. A race never stops and starts again.
- Between data years a value follows a monotone curve in log space (PCHIP), so a bar never overshoots its data; ranks
  glide, a swap taking about a third of a year. A race runs at 60 fps (`fps` in `film.json`), where gliding bars do
  not judder.
- Three acts. A hook of 3 to 4 s (`kit.dataHook`), readable on frame 0: then against now, and the multiple between
  them. The race, 20 to 36 s. A recap of 6 to 9 s (`kit.bumpChart`): every rank from the first year to the last in one
  picture, and one sentence of insight. Never open on a still chart, and never cut away on the last year: land, then
  hold.
- A milestone banner glides in as the clock nears its year and out after it. Each milestone after the first year has
  a `step` mark in `timeline.json` at the moment the race reaches its year, and the music rings a chime on it; a
  milestone moved in the data moves its mark too.
- Transitions: **data-wipe** (a clean sweep from one chart to the next: chapter, contrast, scale) and **match cut**
  (link). A hard cut is the default and needs no reason. Lead changes glow softly, never flash.

## 3. Typography

- Barlow Semi Condensed for titles and labels; LXGW WenKai for Chinese and Japanese. Digits are set in the seal face
  (`fonts.seal`: Courier Prime with Latin, Barlow Semi Condensed with Chinese) at a fixed advance, so a counting value
  does not shake.
- Values are compact and carry their unit (`万亿`, `亿`, `B`, `T`, through `kit.series.formatValue`); a label never
  sits on a bar too short to hold it.
- A value between two data years more than a year apart is an estimate: the race writes `约` (or `~`) before it, and
  the source line says which years were interpolated. Every year the sources give goes into the series.
- Words and numbers are always drawn by code, never by an image generator.

## 4. Colour

- Ivory type (`ink`) on the stage; greys (`ink2`, `ink3`) for axes, ticks and the source line.
- Group colours, one per group: `east` (sky), `south` (coral), `west` (emerald), `north` (violet), `northeast`
  (slate). A film names its own groups in its series and keeps the same colour for a group in every act.
- `gold` for milestones and the multiple in the hook; `accent` (sky) for the one thing to look at.

## 5. Image recipe

- The data is the picture: a film needs no image. `art/recipe.json` exists for a rare backdrop (a map texture, a
  skyline), which sits behind the chart at low contrast and never carries a number.
- The series lives in its own module (`shots/series.js`): `years`, `entities` (`id`, `name`, `color`, `values`),
  `legend`, `totals`, `milestones`, `unit` and `source`. A new topic changes the series, not the engine.

## 6. Sound

- No bed: the floor is silence (`sound.bed: null`). The music is `chrono-pulse`, airy chamber music that rings a
  tonal chime on each `step` mark; `scenedesk music compose <film>` reads the marks.
- A soft sub whoosh under the data-wipe; the hook's cards land with a quiet chime. At most two stings in a film, no
  comic sounds. A voiceless film is the default; narration only when asked for.

## 7. The kit and techniques

On top of the shared kit ([technique.md](../../docs/technique.md)); each call takes `p` (0 to 1) or `year`:

| Call | Draws |
|---|---|
| `kit.dataHook({ p, eyebrow, line1, line2, stats, footer })` | the hook: an eyebrow, a two-line contrast and up to three cards counting to their values |
| `kit.barRace({ data, year, topN, lang, rankWindow })` | the race: bars gliding by rank, the year, the total, the legend, milestone banners and the source |
| `kit.bumpChart({ data, p, maxRank, focusIds, title, subtitle, insight, source })` | the recap: rank ribbons swept left to right, rises and falls coloured, one insight |
| `kit.bubbleDrift({ data, year, xDomain, yDomain, maxRadius, title })` | two measures and a size moving through time, with trails |
| `kit.streamShare({ data, p, title })` | shares of a whole flowing over time |
| `kit.series.pacedYear(p, first, last)` | the year for a shot's progress |
| `kit.series.formatValue(v, { unit, lang })` | a compact value with its unit |

The shared techniques work here: counting (a share of a whole) and side by side (two series, before and after).

## 8. What to avoid

- A number without its year, its unit or its source on screen.
- A year made up to fill a gap, or an interpolated value shown as if it were data.
- Two charts in one frame, or a legend that names more than the groups on screen.
- Ranks claimed beyond what the chart counts: a recap of fifteen places ranks them among those fifteen, and says so.
- A camera move over a chart, a spin, a bounce, a flash on a lead change.

## 9. Checks

The shared checks apply with the genre's limits ([genres.md](../../docs/genres.md#at-a-glance)). In this style they
bite here:

- Reading time: the hook's lines and the source line stay on screen long enough to be read (`reading`); a longer
  source line needs a longer shot.
- Contrast is measured against the stage: greys below 4.5:1 fail (`contrast`).
- Every character drawn is in the film's font subset (`glyphs`); a new label adds its characters.
- Flashes: lead-change glows and wipes stay under three flashes a second (`flashes`).
- Before the final render, look at frames from the hook, the early race, a milestone, the last year and the recap
  (`scenedesk still`), and write what they show in the director's notes.

## 10. Example films

Read them only after your treatment is written (see docs/directing.md, "Comparing with the example").

- `examples/china-gdp-zh/`: *1978–2025 中国各省 GDP 47 年风云录*, a 34-second voiceless chronicle in Chinese at
  60 fps. The hook asks who led in 1978 (neither Guangdong nor Jiangsu) and counts the national total up some 380
  times; fifteen provinces race from 1978 to 2025 past six milestones (Guangdong first in 1989, never since
  overtaken); the recap draws eight provinces' ranks across the 47 years. No series of one vintage for 2016–2019 was at
  hand, so those years are interpolated, and marked as such on screen.

It was made in one-sentence mode: no person has watched it yet. It rebuilds from its folder with
`sh build.sh --offline`.
