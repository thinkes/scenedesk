# Stick-figure explainer

The invariants of the style. What a film may change is in `style.json`; how to draw it is in `engine/`. Use it for
modern topics told through people: psychology, relationships, choices and habits, how groups behave, any idea that
fits on a napkin. For stories of the past, use [ink wash](../ink-wash/STYLE.md).

## 1. Look

- A felt-tip pen on white paper. The paper has a faint, fixed grain and slides with the camera, so a pan across empty
  space is still seen. The empty paper is part of the picture: draw one idea per shot.
- Line, never fill. Every mark has the same round, even width (a person's line is about 3 % of their height); the
  only fills are the small ones: an eye, a dot, a seal badge, a bubble's paper.
- Depth is tone: a layer farther than the subject plane is paler (`depth.haze`), never blurred.
- A person is a circle and four lines: head, body, arms, legs. They may wear a hat, glasses or hair, and carry a
  mood in the face (`neutral happy sad worried angry surprised asleep`). Nothing else is added: no clothes, no hands,
  no shading. A crowd is the same person, smaller.

## 2. Motion grammar

- One thing is drawn at a time, as it is said. A person is drawn head first; a label is written in; an arrow grows
  from its tail; a count appears one by one. Draw it on, then leave it still.
- The camera mostly holds. A slow push (at most 0.13, the same as every shared camera preset allows) keeps a still picture alive; a pan follows a person
  walking; a pull-out shows how small something is. No spins, whip pans or shake.
- Poses are few and readable on a phone: `stand walk run wave point think shrug cheer slump sit`. A pose changes
  with the sentence, not on a loop; walking and running are the only cycles.
- Transitions carry a meaning (§6.14). **Wipe**: place, chapter or contrast, an accent edge crossing the page.
  **Slide**: place or link, one page pushed off by the next. **Iris**: time or chapter, a ring opening on the next
  scene. **Zoom-through**: scale. **Foreground-pass**: place or time. **Match-cut**: link. A plain cut needs no
  reason and is the default between shots of one scene.
- Weather is rare here (rain, snow, mist, petals, dust, smoke), flat marks behind the subject, and always with
  a reason in its first key.
- Light is a tint over the paper: warm for evening and lamplight (`dusk`, `night-lamp`), cool for dawn and
  overcast. Exposure is half as strong as in a painted style, because white paper greys quickly. The only flash is
  lightning.

## 3. Typography

- One family for every role, the hand of the label font (`LXGW WenKai`, which also covers Latin), so a film
  reads as one sheet of paper written by one person.
- Titles are large, in ink, written in with the `write` reveal; at most one title per chapter. Labels are small,
  near what they name, in `ink` or `ink3` (a label that is the thing being thrown away is `ink3`). Words never sit
  on top of a drawing.
- Subtitles are on the `over` layer: ink with a paper halo, above the bottom of the safe area.
- A badge (`kit.mark('seal')`) is an accent rounded square with one to four characters, popped on once, to sign a
  conclusion.
- Words and numbers are always drawn by code, never by an image generator.

## 4. Colour

- Ink on white: `ink` for people and words, `ink2` and `ink3` for what matters less, `ink4` only for the far haze and
  for lines that are not words.
- One accent colour (coral red, `accent`). It is for what the viewer must look at: the coin that was spent, the
  line that climbs, the one person who is different. If two things are red in one shot, one of them should not be.
- Weather and light tint the paper (see Motion grammar); they never add a second colour to a person.

## 5. What the kit adds

On top of the shared kit ([technique.md](../../docs/technique.md)):

| Call | Draws |
|---|---|
| `kit.figure({ key, x, y, h, pose, mood, facing, t, p, color, label, accessory })` | one person standing on `y`; returns where the head and a hand are |
| `kit.crowd({ key, n, cols, x, y, w, h, highlight, p })` | small people in rows; the last `highlight` in the accent; each appearing person taps |
| `kit.bubble({ key, x, y, w, text, tail, kind: 'speech' \| 'thought', p })` | a bubble with its words |
| `kit.icon(name, { key, x, y, size, p })` | `heart bulb clock phone coin book flag house question check warning` |
| `kit.ground({ key, y, x, w, p })` | a line to stand on |

Every call needs a `key` (the stroke's wobble and its sound event are named by it). Poses take the shot's clock
(`t: f.lt`), so a walk is the same on every render.

## 6. Image recipe

Most films need no generated picture: people, icons, charts and diagrams are drawn by code at no cost. Use
generated art only for a scene or an object a pen cannot draw (a particular building, an animal), and then:

- `art/recipe.json` turns a subject into a prompt: marker lines on pure white paper, flat colour, one accent. Every
  prompt avoids text, letters, numbers, signatures, watermarks, frames and borders, plus the recipe's own list.
- Cut-outs are generated on flat white and keyed to transparency (`art.alpha: 'key'`); scenes fill the frame.
- A generated picture must look drawn by the same pen: if it has shading or a second colour, regenerate it.

## 7. Sound

- The pen is a quiet `brush`, once for each thing drawn (a person, an icon, a mark: not once per stroke); counting
  is a `tap`; a badge is a firmer tap; a transition is a breath of air; words being written are silent.
- Room tone (`synth:room`) under everything; a bed only with weather that has one (rain, wind).
- The music is `chamber-whimsy`, bright and light, ducking under the voice. No comic sounds, and at most three stings
  in a film (`style.json`, `sound.stings`); lightning with its thunder is one.

## 8. What to avoid

- Clothes, hands, shading, a second colour on a person, or a face that does more than its mood.
- Two ideas in one shot, or a shot crowded edge to edge: the empty paper is part of the picture.
- Words on top of a drawing; a label far from what it names; any word in `ink4`.
- A pose that loops when it should change with the sentence; a spin, whip pan or shake.
- A generated picture that does not look drawn by the same pen.

## 9. Checks

The shared checks apply (framing, camera speed, transitions, sound sync, contrast, flashes). In this style they bite
here:

- Contrast is measured against white paper, so a pale label (`ink4`) fails; use `ink3` or darker for any word.
- Sound: one brush per thing drawn keeps the film under the crowding limit (`sound`); stings beyond three fail.
- Pictures: a generated picture with shading or a second colour fails its palette check (90 % of it within ΔE 22
  of the palette, `checks.image.paletteP90`; reported by `images`).

## 10. Example films

Read them only after your treatment is written (see docs/directing.md, "Comparing with the example").

- `examples/sunk-cost-en/`: *The Ticket You Already Paid For*, a 71-second narrated explainer in English for viewers
  who know the phrase "sunk cost" and could not say what it means. It opens on a question put to the viewer (fifteen
  dollars, a bad film, twenty minutes in), names the trap, scales it up to the Concorde, turns on one question (if I
  were starting today, would I choose this?), and ends with her walking out into the evening on a long road.

It was made in one-sentence mode: no person has watched or listened to it yet. It rebuilds from its folder with
`sh build.sh --offline`.
