# Cinematic postcard

The invariants of the style. What a film may change is in `style.json`; how to draw it is in `engine/`. Made for a
place, a craft, a season or a mood told on photographs or footage (`genre: commercial`, and cinema without dialogue):
destination films, cultural showcases, seasonal reels, brand anthems. Full-bleed pictures, cuts on the music's bars,
a few words, no narration. For a claim that must read muted, use [kinetic type](../kinetic-type/STYLE.md).

## 1. Look

- One concrete subject a muted viewer names at once: four seasons, a city from dawn to midnight, a craft from earth
  to fire. Never a reel of pretty pictures glued to a slogan.
- The subject is broken into four to six facets that differ in place, scale, texture and light (blossom, hills,
  surf, fields, canopy, hearth, snow, hands). A run of objects shot alike on one table is a catalogue, not a film.
- Every cut shows a picture not seen before (`kit.matchPlate`): a 24-second anthem needs 24 to 30 plates. Choose them
  on a contact sheet before the first render: reject clutter, watermarks, awkward crops of people, borders and two
  near-twins in a row.
- Full bleed and nothing else: no cards, pills, progress bars, boxes behind titles. Plates are composed around one
  recurring horizon line or arc, so cuts between places still feel like one world.
- Every plate breathes: a slow push (`scaleFrom` 1.02 to `scaleTo` 1.07) or a gentle drift, and where the air should
  be felt, light motes and a sun's glow (`kit.atmosphereGlow`).

## 2. Motion grammar

- Cuts land on a bar grid (`scenedesk timeline <film> --bpm 100 --duration 24`: ten bars of 2.4 s), and `phase`
  marks in `timeline.json` (`act2`, `act3`, `climax`, `release`) sit on downbeats, so each change of pace meets a
  change in the score.
- Five acts that accelerate, then release. **Establish** (one bar, one wide picture, no words). **Awaken** (two bars,
  a cut every two beats). **Accelerate** (four bars, a cut every beat; a riser starts in the last). **Climax** (one
  bar, eight unseen plates on half-beats, no words, ending on a picture that matches the finale's shape).
  **Release** (two bars, one wide picture held under the title).
- Hard cuts carry nine cuts in ten. **Light-bloom** (chapter, time, place) is kept for the release;
  **horizon-dissolve** (time, place, chapter) for a slow passage; **match cut** (link) for two shapes that rhyme.
- Pushes stay within `depth.maxPush` (0.14). In the climax, neighbouring plates step gently in brightness, so the
  half-beat cuts never strobe (under three flashes a second).

## 3. Typography

- Three to five words in a 24-second film: one chapter word per facet and a quiet closing title. Never name what the
  picture already shows; no subtitles in a voiceless spot unless the profile asks for them.
- EB Garamond for Latin, LXGW WenKai for Chinese and Japanese, at 0.075 to 0.084 of the frame's height, curved along
  one steady sightline (`kit.arcTitle`, y about 0.30 to 0.32). A chapter keeps its `key` across its cuts, so the word
  stays put while the places change beneath it. Never over a sun, a moon or a busy peak.
- Polarity follows the sky, never a box: ivory (`polarity: 'light'`) over foliage, water and night; ink (`'dark'`)
  over mist, snow and bright skies. A little lift (0.10 to 0.28) for legibility, never a halo on open sky.
- The closing title (`kit.horizonWord`) sits in open sky or an even band of cloud or water that no ridge crosses.
- Words and numbers are always drawn by code, never by an image generator.

## 4. Colour

- The pictures carry the colour; one light grade pulls them into one world (cool shadows, warm highlights, a soft
  vignette and a fine grain), so that places shot by different hands cut together.
- Type is ivory (`ivory`) or ink (`ink`); `gold` is the only accent, for a rule or a mark at the release.
- Seasons, times of day and places may each own a temperature (cool dawn, warm hearth), but neighbouring plates in
  the climax step gently.

## 5. Image recipe

- Found first: open-licence and public-domain photographs and footage, each recorded in `art/manifest.json` with its
  licence and credit (`scenedesk art find`, `art take`, `art import`, `media import`), so `out/CREDITS.md` is
  complete and true.
- Generated plates are allowed for a facet the open archives do not have: `art/recipe.json` asks for a 35 mm
  photograph, full bleed, composed around the horizon line. Every prompt avoids text, letters, logos, watermarks,
  frames and borders.
- A generated plate never stands for a real event or a named real place it does not show.

## 6. Sound

- The score is `anthem`: bundled CC0 concert samples (cello, harp, drums, claves, piano, strings, tambourine,
  glockenspiel) that accelerate with the cuts. Compose it after the timeline: `scenedesk music compose <film>`.
- Cinema effects from the bundled pack: a deep whoosh under light-bloom and horizon-dissolve, a riser into the
  climax, a sub drop and a gong swell on the release (`pack:cine-*`). Room tone under everything (`synth:room`).
- At most two stings, no comic sounds, no generated voice. A mounted private library (`scenedesk library
  audio-dir`) may supply other beds for private films (`scenedesk library search --kind sound`).

## 7. The kit and techniques

On top of the shared kit ([technique.md](../../docs/technique.md)):

| Call | Draws |
|---|---|
| `kit.matchPlate(name, { p, anchorX, anchorY, shiftY, scaleFrom, scaleTo, panXFrom, panXTo, ease })` | a full-bleed plate, its horizon aligned to the shared line, breathing |
| `kit.arcTitle({ key, text, polarity, size, lift, role, p })` | a word curved along the sightline, checked like any text |
| `kit.horizonWord({ key, text, polarity, size, x, y, p })` | the closing title, straight, in open sky |
| `kit.atmosphereGlow({ t, seed, motes, glow, x, y })` | light motes and a sun's breath over a still plate |
| `kit.horizonScene({ mood, arcY, p })` | a painted horizon in code, for studies and previews without plates |

Side by side works here for two places or two seasons in one frame; it is rare, and the frame stays full bleed.

## 8. What to avoid

- A plate shown twice, two near-twins in a row, or a run of tabletop objects.
- Words on the climax's half-beat cuts, or more than five words in a 24-second film.
- A title over a sun, a peak, a face or a busy texture; a halo or box behind it.
- Narration, a generated voice, or a slogan that says what the pictures show.
- A picture without its licence and credit in the manifest.

## 9. Checks

The shared checks apply with the genre's limits ([genres.md](../../docs/genres.md#at-a-glance)). In this style they
bite here:

- Contrast is measured on the plate under each word (`contrast`): a word over a busy or bright patch fails; change its
  polarity or its plate.
- Flashes: half-beat cuts between plates of different brightness count as flashes (`flashes`).
- Credits: every found picture is credited in `out/CREDITS.md` (`credits`); a picture without a licence fails.
- Reading time: a chapter word stays long enough across its cuts to be read (`reading`).
- Before the final render, make a contact sheet (`scenedesk storyboard <film> --contact 0.6`) and look for repeats,
  monotony and words on suns or peaks; write what you find in the director's notes.

## 10. Example films

Read them only after your treatment is written (see docs/directing.md, "Comparing with the example").

- `examples/four-seasons-en/`: *Four Seasons*, a 24-second voiceless anthem on a 100-beat grid: one misty dawn
  without words; Spring, Summer, Autumn and Winter, each word held across its plates as they quicken from two beats
  to one; twelve unseen plates without words, the last eight on half-beats; then light-bloom to peaks above a sea of
  cloud under the title. Thirty plates, none shown twice: 24 found under CC0, 6 generated.

It was made in one-sentence mode: no person has watched it yet. It rebuilds from its folder with
`sh build.sh --offline`.
