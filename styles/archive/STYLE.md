# Archive light table

The invariants of the style. What a film may change is in `style.json`; how to draw it is in `engine/`. Use it for
history told from its records, evidence and how we know, events and their dates, a person traced through letters,
maps and photographs. For a fable or a story told as a story, use [ink wash](../ink-wash/STYLE.md).

## 1. Look

- An evenly lit light table seen from above (angle `top`), its light falling off a little toward the edges. The
  table stays put: inside a transition only the papers on it change.
- Real material lies on it: letters, index cards, clippings, ledgers, maps, telegrams, photographic prints, slides
  and strips of negatives. Each is laid down by a hand we never see: it slides onto the table as it is named.
- Around the material, the archivist's apparatus: a reference tag on a string, a typed label, a date, a source, a
  push pin and a red thread between two things, tape, a rubber stamp, a black redaction bar.
- The loupe is the style's close-up: pressed down over a detail, it magnifies what is under it while the rest of
  the table stays in view. Use it for the one detail the narration names.
- The red grease pencil (a china marker) is the only hand on the material: a ring round a face, an underline under
  a date, an arrow to a signature. Waxy, a little broken.

## 2. Motion grammar

- The camera looks straight down and moves slowly: it settles on a document, travels along a row of prints, pushes
  in a little to read. The loupe, not the camera, makes a close-up.
- Things arrive in the order the narration needs them: the record first, then its detail under the loupe, then its
  reference pinned beside it. A document stays where it was laid; take it away with a transition.
- Transitions carry a meaning (§6.14). **Slide-change**: the papers are slid off and the next ones slid on: another
  place, or a link between two records. **Light-dim**: the table's light goes down and comes up on the next papers:
  time has passed, or a new chapter. **Loupe-zoom**: a loupe ring opens onto the next detail: scale. **Zoom-through**:
  scale. **Foreground pass**: place or time. **Match cut**: link. A plain cut needs no reason.
- Weather does not belong on a table. Dust in the light (`dust-in-light`) and the smoke of a lamp are the only air.
- Light is the room's: a desk lamp's pool (`focus-pool`, `night-lamp`) for a late-night search, a cool overcast for a
  sober record. The table's own glow never flickers.

## 3. Typography

- Labels, references, dates and captions are typed (Courier Prime), and come in a character at a time. Titles are
  set (EB Garamond): a film's title, a chapter, the name of a record. Chinese and Japanese use LXGW WenKai.
- Every reference is real and complete: a catalogue number, an archive and a date, as the source gives them. A
  tag with a made-up number is a fabricated record: never.
- Subtitles are typed: Courier Prime, ink with a halo of the table's colour.
- Words and numbers are always drawn by code, never by an image generator.

## 4. Colour

- The table and the papers carry the colour: cream, manila, newsprint grey, the white of a print's border, the brown
  of a negative. Ink is a warm black (`ink` to `ink3`).
- One accent (`accent`, archival red) for the grease pencil, the pins, the thread and the stamps: what the archivist
  points at. Blue (`blue`) is a signature or a map's water; green (`green`) a ledger's rules.

## 5. What the kit adds

On top of the shared kit ([technique.md](../../docs/technique.md)); every call needs a `key`, places a thing by its
centre and may turn it a few degrees (`rotate`):

| Call | Draws |
|---|---|
| `kit.document({ key, x, y, w, h, kind, rotate, title, text, typed, asset, p })` | letter, card, clipping, ledger, map, telegram or blank; `asset` shows a scan on it |
| `kit.photo({ key, x, y, w, h, rotate, asset, caption, tone, p })` | a print with a white border; tone sepia, grey or colour |
| `kit.slide({ key, x, y, size, asset, label, p })`, `kit.strip({ key, x, y, w, frames, p })` | a 35 mm slide in its mount; a strip of negatives |
| `kit.loupe({ key, x, y, r, zoom, p })` | the loupe pressed down over (x, y), magnifying `zoom` times |
| `kit.tag({ key, x, y, text, tie, p })`, `kit.label({ key, x, y, text, p })` | a reference tag on a string to `tie`; a typed label strip |
| `kit.pin({ key, x, y, p })`, `kit.thread({ key, from, to, p })` | a push pin; the red thread between two pins |
| `kit.tape({ key, x, y, rotate, p })`, `kit.stamp({ key, x, y, text, p })`, `kit.redact({ key, x, y, w, h, p })` | tape; a rubber stamp pressed once; a redaction bar |

`p` lays a thing down (it slides on; `enter: 'fade'` or `'none'` instead), types a label, presses a stamp or the
loupe. Marks (`kit.mark`) are in the grease pencil; `kit.mark('seal')` is a round archive stamp with a word.

## 6. Image recipe

The material is found, not made: museums' open collections (`scenedesk art find` / `take`) give real letters,
maps, photographs and paintings, each kept with its provenance and credited. Lay them on the table with
`kit.document({ asset })` or `kit.photo({ asset })`. A generated picture is a reconstruction, never a stand-in for a
record: `art/recipe.json` asks for a graphite-and-wash drawing that is plainly a drawing, and the film labels it on
the table (a tag or a label: *reconstruction*). Never generate a photograph, a document, a signature or a stamp.

## 7. Sound

Paper is the main sound: a document slid on, a page turned, a tag hung. A pin, a slide set down and the loupe are
a soft tap; a stamp is a thump; typing is a faint tap as it starts, on a document already lying there. Each thing is
heard once, as it lands: a document laid and typed in one movement, a tag's reference and a label's words are part
of it, and strings (a tag's, the red thread) are quiet. Under everything, room tone; music calm and spare
(`music.mood`). No comic sounds and at most two stings in a film.

## 8. What to avoid

- A table crowded edge to edge: three or four records on screen, the one being read nearest the middle.
- A record shown without its source: every found picture keeps its credit, every reference its archive.
- Grease-pencil marks on everything; a loupe that wanders; a stamp as decoration.
- Drama the records do not hold: the style's authority is that it shows its evidence.

## 9. Checks

The shared checks apply (framing, camera speed, transitions, sound sync, contrast, flashes). Specific to this
style:

- Contrast is measured against the papers, not the table: a typed label on manila or newsprint must reach 4.5:1.
- The images check reads the credits of every found picture; a generated reconstruction must be labelled on screen,
  which only a person can confirm (`out/LISTENING.md` asks).
- The light-dim transition darkens the frame slowly; the flash check confirms it never flashes.

## 10. Example films

Read them only after your treatment is written (see docs/directing.md, "Comparing with the example").

- `examples/broad-street-pump-en/`: *The Evidence on Broad Street*, a 77-second narrated explainer in English for
  viewers who like a historical mystery. It opens on the death register and a newspaper of 1854, sets the two
  theories side by side (bad air, bad water), plots the deaths as bars on the Soho map, finds the pump under a loupe,
  tests it against the brewery where no one died and the widow in Hampstead who did, and ends with the handle
  removed on 8 September and the register, map and records pinned together under one word: proven.

It was made in one-sentence mode: no person has watched or listened to it yet. It rebuilds from its folder with
`sh build.sh --offline`.
