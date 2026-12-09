# Evolution arena

The invariants of the style. What a film may change is in `style.json`; how to draw it is in `engine/`. Made for
multi-faction chronological comparison videos — AI model benchmarks, hardware/product generational progress, software
or graphics evolution timelines, and side-by-side technical showdowns (`genre: commercial`, voiceless-first).

## 1. The seven non-negotiable comparison laws

Every multi-faction chronicle follows these seven rules learned from real viewer feedback:

0. **Real outputs, or a label that says otherwise.** A lane shows what each version really made: its own SVG,
   screenshot or recording, imported with its provenance (version, date, prompt, where it came from: `art import`,
   `media import`), never a drawing made to pass for it. When an output cannot be had, leave the version out, or
   redraw it and keep a plain label on screen for as long as it shows ("Illustration: redrawn, not the model's
   output"); a version that did not exist yet when the film is made is never shown. A benchmark names the source of
   its outputs and of any number on screen.
1. **Continuous live motion, never static slides.** Run at **30 fps** (`fps: 30`) with continuous real animation,
   live SVG/Canvas procedural renders, or real imported video clips inside every lane from frame 0 to the last frame.
   Never assemble static screenshot cards with slide-in paper effects.
2. **Real generational & faction differences, 100% neutral framing.** Every generation must visibly look and behave
   differently from the one before it (layout, anatomy, physics, lighting, craft), and every faction must carry its own
   genuine visual signature. **Never** add subjective score badges (`86 pts`), `#1` winner crowns, golden "leader"
   borders, or favor one vendor over another — give all lanes equal width and distinct, balanced accent colors
   (`teal`, `amber`, `sky`, `violet`).
3. **Skip dull early prototypes.** Cut boring single-line or indistinguishable Generation-0 entries so the very first
   arena frame lands with immediate, unmistakable visual contrast across factions.
4. **100% uncluttered artwork inside every lane.** Never overlay targeting reticles, callout pointer lines, bottom
   caption strips, tiny multi-pill version matrices, or floating badges over the comparison viewports. Keep ALL metadata
   outside the artwork in two clean places: the minimalist top milestone bar (`kit.timelineBar`) and each lane's fixed
   dual-line oversized header above its viewport (`Faction · YYYY.MM` at `22–24 px` + bold version name at `40–44 px`).
5. **Synchronous generation flips, never whack-a-mole spotlighting.** Advance all lanes **together** on a steady beat
   interval (e.g. every `4.8–6.6 s` with `7–9 s` held on the flagship finale) using `kit.arenaLanes`'s built-in 3D
   spring-flip version header + diagonal glass sheen + smooth left-to-right wipe. Never dim and flash individual lanes
   out of sync — viewers need calm, simultaneous side-by-side inspection.
6. **Zero-noise studio audio.** Never add noisy `synth:room` or broadband wind beds (`bed: null` in `style.json`). Use
   the clean, noise-free `chrono-pulse` musical world paired with pure tonal `pack:cine-sub-whoosh` (for `portal-zoom`)
   and crystalline `pack:cine-step-chime` (on each synchronous generation milestone). Keep films **voiceless by default**
   unless the user explicitly asks for narration.

## 2. Two-act widescreen architecture

1. **Act I — 3D Split-Hero Cold Open (`0.0 – 4.8 s`, `kit.coldOpen3D`):**
   - Left column: eyebrow glass pill, bold two-line aurora hook title (`36 Seconds` / `3 Labs · 6 Eras` or `60 秒看遍 / ……`),
     crisp one-line premise subtitle, and equal-weight neutral faction pills.
   - Right column: pseudo-3D tilted macOS glass blueprint window live-drawing the film's signature technical schematic or
     preview motif.
   - **Transition (`portal-zoom`, `0.65 s`):** exponential camera dive straight into the right-hand 3D blueprint window
     with directional radial motion blur + pure tonal `pack:cine-sub-whoosh`, emerging directly into the multi-lane arena.
2. **Act II — Multi-Lane Synchronous Arena (`4.8 s – end`, `kit.timelineBar` + `kit.arenaLanes`):**
   - Top strip (`y = 0..10%`): centered title + evenly-spaced milestone dots with start/end year labels.
   - Fixed lane headers (`y = 12.5..23.3%`): dual-line large bold version identity triggering a 3D `rotateX` spring flip
     and glass sheen sweep on every synchronized generation step.
   - Clipped viewports (`y = 25..95.5%`): 2, 3, or 4 equal-width live viewports with smooth left-to-right generation
     wipes and zero in-frame overlays.

## 3. Data-driven authoring (Timeline-as-Code)

Store factions, generation milestones (`version`, `date`, `step` timestamps) and visual parameters in a dedicated data
module (e.g. `shots/chronicle.js`) and mirror generation flip times as `{ "kind": "step", "start": <sec> }` marks
(plus `{ "kind": "portal", "start": 4.8 }`) inside `timeline.json`. `scenedesk music compose <film> --world chrono-pulse`
reads those marks automatically to land crystalline harmonic chimes on every generation flip. When comparing named AI
labs or tools on screen, declare them in `film.json` under `checks.credits.allow` so the vendor-watermark check permits
subjects that the film is explicitly about.

## 4. Mandatory visual self-check before final render

Before rendering all frames, extract `scenedesk still` frames for: (a) the 3D cold open (`~2.4 s`), (b) the mid-point
of `portal-zoom` (`~4.9 s`), (c) Generation 1 right after opening, (d) a mid-wipe generation flip, and (e) the final
flagship generation + `cover-16x9.png`. Verify large readable version numbers on a phone screen, zero clutter inside
viewports, neutral parity across lanes, and zero clipping or noise floor in `mix/premaster.wav`.
