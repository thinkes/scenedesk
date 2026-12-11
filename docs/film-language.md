# Film language

Cuts, transitions, camera, time, sound, light and weather form a grammar, the same in every genre. Each device means
something the viewer can read; each use gives its reason (`why`); and whatever can be measured is checked
(`scenedesk check`, see [checks.md](checks.md)). How much of it a film may use (how many transitions, how fast a
pan) is set by its genre ([genres.md](genres.md#at-a-glance)) and its style (`styles/<style>/STYLE.md`). The library
supplies the devices ready-made ([library.md](library.md)); the code that plays them is described in
[technique.md](technique.md).

## Shot changes

- **The default is a hard cut.** It needs no reason.
- **Sizes**: wide, medium, close, detail. Two shots in a row from one scene differ by at least 1.4× in the size of the
  subject (the genre's `framing.minRatio`: 1.25× in a commercial), or the cut reads as a jump. *Checked*
  (`framing`), unless the cut is a link (a match cut).
- **Angles**: eye level is neutral; high makes the subject small or exposed; low makes it strong; straight above reads
  as a map. Each shot names its `size` and `angle`, and its art is drawn that way: a close shot is drawn close, never
  cropped from a wide picture (a photograph or footage may be reframed within itself while it stays sharp).
- **J and L cuts**: the next line's sound arrives before its picture, or the last line runs on under the new picture.
  Write them as anchor offsets (`from: 'l05-0.6'`).
- **Eye trace**: across a hard cut, the eye is still where the last shot left it. Put what matters in the next shot
  near that point, unless the jump is the point (a shock, a contrast); then say so on the cut:
  `transition: { kind: 'cut', means: 'contrast', why: '…' }` (it draws nothing; `eye-trace` reads the meaning).
- **Match cut**: one shape in the same place on both sides of the cut (a full moon becomes a clock face): the two things belong
  together.
- **Empty (pillow) shot**: a place with no one in it, held for a breath after a weighty point, with only its bed
  (recipe `pillow-shot`).
- **Montage**: short shots cut on words or beats, to compress time or show a process (recipe `montage`). Each needs a
  picture, so its cost shows in the estimate.
- **Cross-cutting**: two lines of action alternate to be compared, each keeping its side of the screen and its own
  light (recipe `cross-cut`).
- **Screen direction**: within a scene, characters keep their side of the screen, and two people facing each other
  keep facing that way from shot to shot. *A question in the treatment.*

## Transitions

A transition other than a cut means exactly one thing: **time** passes, the **place** changes, a **chapter**
begins, the **scale** changes, two things are **linked**, or two things **contrast**. Each style's `style.json`
lists its transitions and the meanings each may carry (`scenedesk library search --kind transition --style <style>`
shows the ready-made ones and what they are for); a shot's transition names its meaning and its reason:

```js
transition: { kind: 'ink-bloom', dur: 1.2, means: 'time', why: 'years pass at the frontier' }
```

| Style | Transition | Means |
|---|---|---|
| ink wash | ink-bloom | time, place, chapter |
| sketchnote | page-turn | chapter, time |
| kinetic type | snap-wipe | chapter, contrast, place |
| cinematic postcard | light-bloom, horizon-dissolve | chapter, time, place |
| every style | match-cut | link |

- No transition covers the hook or a key phrase, and there are at most as many a minute as the genre allows (two in
  an explainer, fifteen in a commercial; the profile may change it). *Checked* (`transitions`).
- Used for decoration, a transition is a fault: if it means none of the six, cut.

## Camera

One camera serves every style: a multiplane camera. Everything drawn sits on a layer at a depth `z` (1 is the subject
plane, larger is farther). A layer at depth `z` seen from a camera at `(x, y)` with push `p` is scaled by `z / (z − p)`
and shifted by `−(x, y) / (z − p)`, so a pan moves near layers more than far ones and a push enlarges near layers
more.

| Move | Tells the viewer | Preset |
|---|---|---|
| establish, then push in | where we are, then what matters here | `establish-push` |
| pull back | the detail first, then what it belongs to | `reveal-pull`, `scale-out` |
| pan along the scroll | a journey; one place leads to the next | `scroll-stations` |
| follow | keep pace with something that moves | `follow` |
| rise / sink | lift toward the sky or the peaks / down to the ground or into thought | `rise`, `sink` |
| tilt to reveal | the subject, found where it stands | `tilt-reveal` |
| push to the centre | something small is about to matter | `scale-in` |
| hold, breathing | stay with a picture while it is spoken about | `hold-breathe` |
| settle on | the eye finds the subject | `settle-on` |
| return | the same view as before, now understood differently | `return` |

- Every move states what it tells the viewer (`why` on its key). Moves ease in and out (`sine` for long pans) or
  settle without overshoot.
- **Pans keep to the genre's pace**: at most a seventh of the frame width a second in an explainer, a fifth in a
  documentary, a quarter in cinema and 0.45 in a commercial (at 24 fps), unless the camera follows a
  subject (marked `follow: true`, a warning). *Checked* (`camera`), which also lists every move with its reason.
- The push is limited by the style (ink wash: 0.13, a 1.15× enlargement); a close picture is drawn, not zoomed.

## Time

A shot can key its own clock (`time: [{ at, rate, why }]`, rate 0 to 8):

- **slow motion** for a decisive moment (an ink drop falling, a stroke that changes everything);
- **time-lapse** for passing time: clouds, mist, shadows and light running fast (recipe `time-passes`);
- **freeze**: the picture holds, a little dimmed, while code circles, points and labels (recipe `freeze-annotate`).

The voice, the camera and the light keep film time, so the camera can move through a freeze; the drawing, the weather
and the sound cues follow the clock, so foley stays in sync. Every time key gives its reason.

## Sound

Under the voice and the music lie three layers, plus accents:

- **Beds**: room tone and places (wind, rain, birds, water). A scene's bed may arrive up to a second before its
  picture (a J cut in sound). Beds are planned from each shot's weather and the style's room tone.
- **Foley**: what is drawn makes its sound: a brush stroke, paper, ink, the seal's press, a counted tap.
- **Transition sounds**: soft air, or paper brushing past.
- **Accents and stings**: drums, gongs, bells, rolls, heartbeats; each style limits them. Ink wash: no comic sounds,
  at most two stings in a film; a lightning flash with its thunder is one sting.
- **Silence**, the strongest accent: take the music out, and even the bed, for a breath before a turn or after a
  weighty line, and what comes next lands.

Rules, *checked* (`sound`): every foley and transition sound comes from a picture event and peaks 0–2 frames after
it (viewers notice sound about 45 ms early or 125 ms late, ITU-R BT.1359); variants rotate; sounds of one type keep
a minimum spacing; more than eight sound events in ten seconds is crowded (a quick run or a steady beat of one
sound is one event); no sting lands on the hook or a key phrase. The music
ducks under every line by the genre's depth (12 dB, 10 in cinema, 9 in a commercial) and the beds 6 dB, and the final
mix is mastered to −14 LUFS with a true peak at or under −1 dBTP (`loudness`).

Never shipped: sounds whose terms forbid standalone redistribution or commercial use.

## Light

A pass over paper and ink alike, keyed like the camera, each change with its reason:

| Light | Tells the viewer | Preset |
|---|---|---|
| warmth and exposure | the time of day and the mood | `dawn`, `day`, `dusk`, `overcast` |
| a pool | where the attention goes | `focus-pool`, `night-lamp` |
| flicker | a candle or a lamp, breathing (never a strobe) | `candle-flicker` |
| backlight | the subject becomes a shape against the light | `backlight` |
| dappled | the shade of leaves or a window | `dappled` |
| vignette | keep the eye in the middle (stacks with others) | `vignette` |
| lightning | one flash: shock, a sudden turn (a sting) | `lightning` |
| paper relief | the paper's own surface under a low raking light | the style's default |

Light never pulls text below its contrast minimum (`contrast`), and nothing flashes more than three times in any
second (WCAG 2.3.1, `flashes`). Both *checked*.

## Weather and air

Snow, rain, falling petals or leaves, drifting mist, rising smoke and dust in light, drawn by code on the depth
layers (presets `snowfall`, `rain`, `falling-petals`, `mist-drift`, `incense-smoke`, `dust-in-light`). Each use says
what it tells (the season, the weather, the mood) and brings its bed: rain comes with the sound of rain. Near layers
stay sparse, so the subject stays clear; the weather follows the shot's clock, so slow motion slows the rain too.

## Formats

A film is composed for the format it is shown in (`--preset`), never cropped from another one.

- **9:16, for phones.** The frame is a column: one subject, centred, its face or its point in the upper middle third;
  words inside the safe area, clear of the platform's buttons along the bottom and the right edge (the profile's
  `safeAreas`), and larger than in 16:9. The first frame is often the cover. Most phones start muted, so burn the
  subtitles in (`subtitles.burnIn`) and put what matters on screen. A move may travel up and down as readily as
  across.
- **1:1.** A centred, balanced frame, its words in the middle four-fifths.
- **16:9.** Room for wide views, lateral pans and two subjects side by side.

## Left out

Glitches, chromatic splits, light leaks, lens flares, god rays, strobing (never exceed 3 flashes/s), 3D flips,
shatters, and generic interface dings. Real drums, percussion, strings, brass, bells and swells take their place
within each style's sound world (`pentatonic`, `stomp`, `groove`, `cinematic`, `anthem`, `waltz-noir`, `chamber-whimsy`,
`jazz-noir`, `doc-pulse`).

Genre-specific camera grammar belongs only to the styles that earn it: `kinetic-type`'s center-anchored
`role: 'flash'` beat cuts, `snap-zoom`, and `dutch-tilt`, plus `kit.splitMatch` split-screen match-cuts for
commercial promos. Keep calm explainers grounded and steady.

## References

- the [multiplane camera](https://en.wikipedia.org/wiki/Multiplane_camera);
- [J and L cuts](https://www.adobe.com/creativecloud/video/discover/j-cut-and-l-cut);
- [BT.1359 tolerance windows](https://www.forasoft.com/learn/audio-for-video/articles-audio/lip-sync-itu-r-bt-1359-tolerance-windows);
- [camera panning speed](https://red.com/red-101/camera-panning-speed);
- [WCAG 2.3.1, three flashes or below threshold](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html).
