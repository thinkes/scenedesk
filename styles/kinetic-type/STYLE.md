# Kinetic typography

The invariants of the style. What a film may change is in `style.json`; how to draw it is in `engine/`. Made for
commercials (`genre: commercial`): launches, teasers, manifestos, offers and social ads that must work with the sound
off. Here the words are the pictures. For a story told in pictures, choose another style.

## 1. Look

- A dark board (`paper`, obsidian) with a faint modular grid (`grid`). The grid is the page: type sits on its lines
  and columns, and the board is never filled edge to edge.
- One idea a frame: one headline, one number or one proof, at most three blocks (a headline, a card, a pill), with
  generous empty board around them.
- Every word that carries the proposition is large enough to read on a phone, muted, in the time it is held.
- Depth is shallow (`depth.haze` 0.12): near and far differ in size, hardly in tone. The light is a studio's: neutral,
  with a pool (`focus-pool`) for the hero.

## 2. Motion grammar

- Words arrive decisively and settle: a headline rises out of its baseline and locks, a counter runs up to its value,
  a bar grows to its share, a card slides in under its accent rule. Nothing bounces, wobbles or spins.
- A move lands on a beat or on the word it shows; between moves the frame holds still long enough to be read. A film
  cut to music anchors its shots to the beat grid (`scenedesk timeline <film> --bpm <n>`; anchors `beat.N`, `bar.N`).
- Transitions carry a meaning. **Snap-wipe** (an accent band sweeps across): the next chapter, a contrast, another
  place. **Band-split** (the card parts along its accent rule to show what is behind it): a contrast, a chapter, a
  change of scale. **Zoom-through**: scale. **Match cut**: link. A hard cut is the default and needs no reason.
- The camera barely moves: a push of at most 0.13, a settle onto a block. A commercial's pace allows quicker pans
  (about a third of the frame a second), but type that travels cannot be read.
- Accents and sweeps never strobe: no more than three flashes in any second.

## 3. Typography

- Barlow Semi Condensed for titles, labels and subtitles; LXGW WenKai for Chinese and Japanese. Headlines bold, one
  or two lines; sub-lines and labels about a third of the headline's size.
- A number is drawn by `kit.counter`, with its unit and its label, and shown only with a basis the treatment can name
  (claims in [genres.md](../../docs/genres.md#commercial)).
- Subtitles in ivory with a halo of the board; burned in for vertical films and muted feeds (`subtitles.burnIn`).
- Words and numbers are always drawn by code, never by an image generator.

## 4. Colour

- Ivory type (`ink`) on the obsidian board; greys (`ink2` to `ink4`) for sub-lines, rules and the grid.
- One accent (`accent`, a hot vermilion by default) for what the viewer must see: the rule under the headline, the
  number, the action. A brand replaces it with its own (`kineticType({ palette: { accent: '#…' } })`) and checks its
  contrast.
- Two spares for data, never for decoration: `cobalt` and `lime`, one at a time.

## 5. Image recipe

- The type is the picture; most films need no image. When a product must be shown, import the brand's packshot
  (`scenedesk art import`) or generate one: `art/recipe.json` asks for a studio packshot on flat white, keyed to
  transparency (`art.alpha: 'key'`). A logo is always imported, never generated.
- Every prompt avoids text, letters, numbers, logos and watermarks.

## 6. Sound

- Tight taps (`synth:tap`) as headlines, cards and counters land; air under a snap-wipe or a zoom; a tap for the
  band-split; a drum for a stamp (`seal`). Up to four stings in a film; no comic sounds, risers, braams or whooshes.
- Music bright (`music.mood`) and cut to its grid; under a voice it ducks, and in a voiceless film it leads. Room tone
  (`synth:room`) under everything; a beat of silence before the proof makes it land.

## 7. The kit and techniques

On top of the shared kit ([technique.md](../../docs/technique.md)); every call needs a `key` and takes `p` (0 to 1)
for its entrance:

| Call | Draws |
|---|---|
| `kit.headline({ key, text, sub, x, y, size, align, color, accent, maxWidth, p })` | a headline rising out of its baseline, an accent rule under it, then a sub-line |
| `kit.counter({ key, from, to, prefix, suffix, decimals, label, x, y, size, align, color, p })` | a number counting up to its value, with its label |
| `kit.card({ key, x, y, w, h, title, body, tag, fill, accent, p })` | a feature or price card under an accent rule |
| `kit.bar({ key, x, y, w, h, value, label, color, p })` | a bar growing to a share (0 to 1), labelled |
| `kit.pill({ key, text, x, y, fill, color, p })` | a rounded badge or button |
| `kit.rule({ key, x, y, w, color, p })` | a hairline rule drawn across |
| `kit.cta({ key, title, action, url, x, y, p })` | the closing lockup: the brand, the action, where |
| `kit.stomp({ key, text, theme, accentBar, p })` | one word filling the board on one beat, the board dark, light or the accent (`theme`) |

The shared techniques work here: side by side (two claims, or before and after), counting (a share of a whole) and the
relationship map. The commercial recipes fit this style best: `hero-reveal`, `problem-solution`, `proof-number`,
`beat-montage` and `end-lockup` (`scenedesk library search <words> --genre commercial`).

## 8. What to avoid

- More than three blocks on a frame, or two ideas on one: the second idea is the next shot.
- Type that moves while it should be read, or a frame cut before its words can be read twice.
- Accent text below its contrast on the board; dark text on the board at all.
- Glitches, chromatic splits, light leaks, risers and whooshes: decoration that means nothing.
- A claim without its proof, or the absolute words advertising law forbids (in Chinese, `最佳`, `第一` and their
  like).

## 9. Checks

The shared checks apply with the genre's limits ([genres.md](../../docs/genres.md#at-a-glance)); for a commercial,
the hook within 3.5 s, up to six transitions a minute, quicker pans and a 1.25× size change across a cut. In this
style they bite here:

- Contrast is measured against the board: a label below 4.5:1, or a title below 3:1, fails (`contrast`).
- Reading time: every text stays on screen long enough to be read (`reading`); a muted viewer depends on it.
- Flashes: accent sweeps and band-splits stay under three flashes a second (`flashes`).
- The pre-render checks (fonts, glyphs, a repeatable frame) run before every render.

## 10. Example films

Read them only after your treatment is written (see docs/directing.md, "Comparing with the example").

- `examples/scenedesk-spot/`: *One Sentence In*, a 23-second voiceless spot for scenedesk itself, cut on a 126-beat
  grid: a film-maker's call and a promise in three pairs of words, the chores it does away with, two numbers anyone
  can count in this repository, a silence that asks the doubter's question, eight beats that answer it, and the
  lockup.

It was made in one-sentence mode: no person has watched it yet. It rebuilds from its folder with
`sh build.sh --offline`.
