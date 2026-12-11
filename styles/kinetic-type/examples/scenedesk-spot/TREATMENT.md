# Treatment — One Sentence In (scenedesk-spot)

**Genre:** commercial · **Style:** `kinetic-type` · **Length:** 22.9 s, 12 bars at 126 BPM, voiceless · **Sound world:** `stomp`

## Topic cards or brief

- **Product:** scenedesk, a library an agent uses to make short films in code.
- **Audience:** developers and makers who have made, or given up on, a video in a timeline editor.
- **Proposition:** one sentence in, a finished film out.
- **Proof:** numbers anyone can check in the repository: the built-in styles and the library's items, counted on screen
  and held by a test (`tests/checks.test.mjs`).
- **Tone:** confident, fast, a little dry; no superlatives, no claims a viewer cannot check.
- **Mandatories:** the name, once, in the lockup; words drawn by code; flashes within the limits (under three a second).
- **Action:** remember the name and the idea "direct in code".
- **Platforms and lengths:** 16:9 for a README and a talk; muted autoplay must still read, so every word is on screen.

## Logline

A film-maker's call to roll, a promise in three pairs of words, two numbers anyone can count, a silence that asks
the doubter's question, and eight beats that answer it.

## Audience: understand / feel

Understand: you describe the film; the library directs, renders, mixes and checks it. Feel: the relief of skipping
the timeline, and the small surprise of a silence in the middle of a beat.

## Candidate structures (three)

1. **Problem, then answer**: the chores struck out one by one, then the tool. Clear, but it opens on complaints.
2. **Promise, proof, doubt, answer**: say it, count it, let the music stop for the doubt, answer on the beat. Chosen.
3. **A film made live**: one sentence typed, a film appears. Honest, but slow for 20 seconds and it needs a screen
   recording, which the style keeps out.

## Chosen structure and why

The second: a commercial earns its claim by proof, and the stopped beat makes room for the one question a viewer has.
The chores keep a place in it, as bars 3–4, after the promise and not before.

## Beat sheet and time budget

| Bars | Time | Beat | On screen |
|---|---|---|---|
| 1–2 | 0–3.8 s | the call and the promise | `ROLL` `CAMERA.` `ONE` `SENTENCE.` `TEN` `STYLES.` `ZERO` `SLIDES.` |
| 3–4 | 3.8–7.6 s | what you no longer do | `NO` `TIMELINE` `DRAGGING.` `NO` `KEYFRAME` `GUESSING.` |
| 5–6 | 7.6–11.4 s | proof, counted | 1 → 10 styles; 10 → 139 presets, cameras, sounds and recipes; `EVERY FRAME DETERMINISTIC` |
| 7–8 | 11.4–14.3 s | the doubt, in silence | *Wait. Can code really feel like cinema?* |
| 9–10 | 14.3–18.1 s | the answer, on the beat | `WATCH.` `INK.` `SKETCH.` `TYPE.` `FRAME.` `CUT.` `MIX.` `MASTER.` |
| 11–12 | 18.1–22.9 s | lockup | `SCENEDESK` · `DIRECT IN CODE` · `10 FILM STYLES · ONE CLI` |

## First image, last image

First: `ROLL` on the dark stage, on the first kick: the call that starts a take, so the viewer knows a film is coming.
Last: the name over its one-line promise, held for almost five seconds while the music ends.

## Voice

None. The words are the voice; the beat is their delivery.

## References: learn / do not take

Learn from type-led spots in general: one word a beat, the board flipping between dark, light and the accent colour,
a stop in the music to make the next hit land. Do not take any spot's words, layout, colours or music: the words here
are written for this product, and the score is composed in code for this timeline.

## Style and techniques

`kinetic-type`: `kit.stomp` for the beat words, `kit.counter` and `kit.bar` for the proof, `kit.headline`, `kit.pill`
and `kit.rule` for the lockup. Counting technique for the two counters.

## Film language

Hard cuts on the beat inside each bar (a cut is the word changing); a `snap-wipe` for contrast into the chores, a
`band-split` to open the proof, a second `snap-wipe` into the lockup. The camera breathes (`hold-breathe`, under 3 %)
except one `snap-zoom` as the beat drops back in. Polarity flips stay under three a second (`flashes`).

## Music plan

`stomp`, bright: kick and clap on the grid from the first frame, a dead stop for bars 7–8 (a `pause` mark in
`timeline.json`), the full groove back for the answer, and a ring-out under the lockup rather than a cut.

## Facts and sources

- 10 built-in styles: the folders under `styles/` with a `style.json`.
- 139 library items: `library/index.json`.
- Both numbers are held by a test, so the film fails its build when they change.

## Risks

- Twelve stomp hits in ten seconds can tire; the silence in bars 7–8 is the rest.
- The numbers date the film; the test catches it.
- Small type in the lockup on a phone: `10 FILM STYLES · ONE CLI` is the smallest line and must stay legible.

## How this film differs from the style's example

It is the style's example. A new kinetic-type film should not open on a film-maker's call, count the same kind of
numbers, or stop its music in the same place.
