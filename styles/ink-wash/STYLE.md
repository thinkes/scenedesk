# Ink wash

The invariants of the style. What a film may change is in `style.json`; how to draw it is in `engine/`.

## 1. Look

- Ink on warm rice paper. The paper is always there: its tone, its faint fibres and its tooth show through every
  stroke, and the empty paper is part of the picture, never a background to fill.
- A hand scroll. The film travels along one long sheet (three frames wide by default); a pan is the scroll moving
  under the eye, not a camera flying.
- Depth by tone, not by detail. Near ink is dark and crisp; far ink is pale and soft (`depth.haze`, `depth.blur`).
  Distant ranges are a wash and a ridge; mist is where the paper is left bare between them.
- Light is a wash over paper and ink alike: warm for afternoon and lamplight, cool for dawn, rain and winter. The
  paper's relief shows under a low raking light. Flicker is a breath, never a strobe; lightning is the only flash.
- Grain is the paper's own and does not move.

## 2. Motion grammar

- Stillness, then one stroke. Most shots hold, and one thing is drawn, revealed or moved. A move has a reason
  (`why`) and ends in a settle.
- The camera: pans along the scroll, a slow push of at most 0.13 (a 1.15× zoom on the subject), rises and sinks.
  No spins, no whip pans, no shake except a lightning strike.
- Shot sizes go wide → medium → close as the story narrows; a detail shot is for the one object that matters.
  A close shot is drawn close, never cropped from a wide picture.
- Transitions carry a meaning (§6.14). Ink-bloom: time, place or chapter. Paper-fade: chapter or time. Scroll:
  place or link. Ink-drip: time or chapter. Mist-dissolve: time or place. Brush-sweep: place, contrast or
  chapter. Match-cut: link. Zoom-through: scale. Foreground-pass: place or time. A plain cut needs no reason and
  is the default between shots of one scene.
- Atmosphere follows the shot clock: snow, rain, petals, leaves, mist, smoke, dust. It is weather with a reason
  given in its first key, and it stays behind the subject unless it is the subject.

## 3. Typography

- Titles in the calligraphy family (zh: Ma Shan Zheng; en: EB Garamond), written in with the `write` reveal and
  given a dry-ink texture. One title per chapter at most.
- Labels in the label family (zh: LXGW WenKai; en: EB Garamond), small, in ink, set in the empty paper, never on
  a busy wash.
- Subtitles on the `over` layer: the subtitle family, ink with a paper halo, above the bottom of the safe area.
- A seal (`kit.mark('seal')`) signs a title or a conclusion: vermilion, one to four characters, pressed once. Its
  characters are carved in the seal hand (Ma Shan Zheng) in every language, as a painter's seal is.
- Chinese and Japanese may be written vertically (`vertical: true`), as an inscription in the empty sky of the
  picture: columns read right to left, each written down its length as its words are spoken, the seal at the foot
  of the last column. Keep an inscription to the upper third and clear of the ridge line.
- Words and numbers are always drawn by code, never by an image generator.

## 4. Colour

- Ink in five tones (`ink` to `ink4`) carries almost everything. Colour is a wash, rarely more than one per shot:
  ochre for earth, autumn and lamplight; indigo for far hills, water and night; seal red for the seal, a sun and
  one mark of emphasis per film section.
- Petals are a pale seal red, leaves ochre, snow the white of the paper.
- Nothing saturated, no gradients that are not washes, no pure black fills larger than a figure.

## 5. Image recipe

- `art/recipe.json` turns a subject into a prompt: a prefix, a suffix per kind (anchor, character, prop, icon,
  scene), and words for each shot size and angle. Every prompt avoids text, letters, numbers, calligraphy,
  signatures, seals, stamps, watermarks, frames and borders, plus the recipe's own list.
- Characters, props and icons are generated on flat paper and keyed to transparency (`art.alpha: 'key'`);
  scenes fill the frame.
- Before generating, look at what code and found pictures give: the scenery helpers draw mountains, trees (pine,
  bare, willow, bamboo, round), water, moon and sun, boats, houses and pavilions, bridges, walls, birds, grass,
  rocks, clouds, robed figures and horses for nothing; museum paintings (`scenedesk art find`) are real.

## 6. Sound

- Beds: wind for snow and open country, rain for rain, a quiet room for interiors and smoke.
- Foley follows the drawing: a brush on paper when a stroke is painted, ink when a picture soaks in, paper when
  it is turned or scrolled, the seal's press.
- Transition sounds: air for ink-bloom, mist and zoom-through; paper for paper-fade and scroll; ink for ink-drip;
  brush for brush-sweep. At most two stings in a film, and no comic sounds.
- Music, when there is music: sparse plucked strings (guqin, pipa) and a breathy flute over a drone, pentatonic,
  slow; it leaves room for the voice.

## 7. Techniques in this style

- Side by side (two scenes on one sheet, a dry brush dividing them), counting and proportion (ink dots that are
  counted out, a few toned in seal red), the relationship map (figures and places joined by brush lines).
- Scale zoom and evidence annotation work when the ink stays sparse.

## 8. What to avoid

- Filling the frame. Empty paper is a third of most frames.
- Outlines of even width; every line presses and lifts.
- Photographs dropped in unchanged; a found picture is laid into the paper, cropped to the frame and credited.
- Glow, lens flares, drop shadows, gradients that are not washes, bokeh, three-dimensional camera moves.
- Fast cutting. A shot shorter than a second and a half needs a reason.
- A transition used for decoration: if it does not mean time, place, chapter, scale, link or contrast, cut.

## 9. Checks

- Images: no text found (offline OCR), a clean flat border on cut-outs (`checks.image.cleanBorder` ≥ 0.95), and
  colours near the palette (90 % of pixels within ΔE 18).
- Frames: deterministic for a seed; a 50 % ink layer lands between 40 % and 55 % luminance on the paper; far ink
  is paler than near ink; a pan of n scene units moves the paper n pixels.
- Light: neutral light changes nothing; a flicker never swings far enough to count as a flash.
- Transitions: both shots draw only inside the transition window, and an ink-bloom's mask only grows.
- Reading, contrast and subtitles: the shared checks (`scenedesk check`).

## 10. Example films

Read them only after your treatment is written (see docs/directing.md, "Comparing with the example").

- `examples/old-man-horse-en/`: *The Old Man Lost His Horse*, in English, for viewers who have never heard the story;
  three verdicts side by side, a count for the war, a chain of events; it ends in spring with father, son and two
  horses, and the English title written in.
- `examples/old-man-horse-zh/`: the same story in Chinese, for viewers who know the saying but not its second half; it
  opens on the saying written in the sky and stopping at three dots, and ends on the old man alone at dusk under
  the source's own words, written column by column.

Both were made in one-sentence mode: no person has watched them yet. Each rebuilds from its folder with
`sh build.sh --offline`.
