# Phase 1 notes

What phase 1 delivered, what it left, and what phase 2 should change. Written at the end of phase 1 from the plan's
definition of done ([phase-1.md](2026-11-16-phase-1.md)), the review of the code, and the first two films made in
one-sentence mode. Nothing here says a person has watched or listened to any film: no gate was decided by a person.

## Against the definition of done

| Item | Status |
|---|---|
| `npm test` and `npm run test:py` pass | Yes: 348 JavaScript tests and 12 Python tests on macOS (Apple M4 Pro). Browser tests run in software raster mode, as the plan wants. Not run on Linux. |
| `scenedesk check --repo` passes | Yes: size budgets, library (55 items valid, every pack sound licensed), licence hygiene (MIT intact, no font binaries or macOS `say` audio tracked); the private-terms check has nothing to look for until a `private-terms.txt` exists. |
| Both example films delivered, gates 1–4 approved | **Delivered and passing every check, with gates recorded as skipped** (one-sentence mode), not approved. Apple macOS `say` `.flac` audio was removed from the repository and history to comply with Apple's macOS SLA; rebuild with your own recordings or a licensed voice (`scenedesk voice plan` / `synth` or `import`, then `scenedesk build`), and run `scenedesk gate` after a person watches and listens. |
| Film-language checks pass on the examples | Yes (framing, camera, transitions, sound, contrast, flashes), with the speech check's candidates listed for a person. |
| The library holds the phase-1 set | Mostly: 11 transitions, 12 camera moves, 12 recipes, 11 lights, 6 atmospheres as planned. **Sound pack v1 has 33 sounds, all made in code (CC0), not about 200**: the recordings the plan counted on (the owner's session, CC0 instrument samples) are not made. Users with their own local audio collection point scenedesk at it outside the repository (`scenedesk library audio-dir <folder>` / `SCENEDESK_AUDIO_DIR`); shared CC0 recordings can still join the pack through `scenedesk library build-sounds <folder> --list <list.json>`. |
| The one-sentence smoke test in a fresh agent session | **Not run.** The three skill entries (Claude Code, Codex, Antigravity) and `bootstrap.sh` are tested; the agent session is the owner's. |
| The reel's performance recorded against §6.8 | There is no reel film. Measured on the stick-figure example instead (1080p, 24 fps, 4 workers, GPU, Apple M4 Pro): 1,704 frames in 31 s, about 55 fps, a little under the 60 fps target; the whole build (render, mix, master, covers, every check) takes about two minutes for a 71 s film. Software mode was not timed. |
| This file | Here. |

## Left undone on purpose

- **Live paid API calls.** Volcano Engine voices and the remote image APIs (`google`, `openai`) were tested against local mock servers rather than live keys (no credentials on the build machine). Local CLI bridges (`antigravity` via `agy`, `codex` via `codex`) and host-agent handoff (`--provider agent` + `art fulfill`) are shipped and tested against fake CLIs and real image checks.
- **Linux.** Setup and the render were dry-run only.
- **Incremental renders, drafts, master mode, the similarity check, CI golden clips, sound pack v2.** Phase 2, as
  planned.

## Added after the first review of phase 1

- **A second style, `stick-figure`**, for modern topics told through people: a pen on white paper, one accent colour, a
  person drawn as a circle and four lines (ten poses, seven moods), a crowd, bubbles, eleven icons, wipe / slide /
  iris transitions, and its own example film, *The Ticket You Already Paid For*, made in one-sentence mode. Camera
  presets, nine lights, four weather presets and ten recipes now list both styles; three transitions are new.
- **`scenedesk storyboard`**: the shot list (分镜表) for the animatic gate, built from the film's own page; `deliver`
  writes it into the package.

## What phase 2 should change

From the work above and the checks that caught real mistakes:

1. **The other four styles** (sketchnote, line-art cutaway, coloured pencil, archive light table). The stick-figure
   style shows the cost: about 1,000 lines of engine, a library set, a test film and an example. Write the next style
   from `styles/stick-figure/` rather than from ink wash; it is the smaller contract and needs no WebGL.
2. **The gallery draws in ink wash only** (`library/gallery/scene.js` is ink-wash test art). Items that list only
   `stick-figure` have no preview. Give the gallery a scene per style, and make the harness choose by `--style`.
3. **A sound at 0 s fails the sync check** because its attack has no room before the event. Either shift the whole
   foley track by the longest attack, or drop an event with no room and say so; today the author must start the first
   drawing a few tenths in ([checks.md](../checks.md)).
4. **Sound is crowded by drawn parts.** A person or an icon is several strokes, and each stroke is an event. The
   stick-figure kit now sounds once per drawn thing (the other strokes name a sound no cue plays); the kit could
   group events itself (one `group` key per helper) so a style cannot forget.
5. **Renders are not incremental**: a one-line change re-renders every frame (31 s here, minutes for a long film).
   Segment fingerprints are the first thing to build.
6. **The sound pack** (about 200 sounds in v1, 400 in v2) needs the recording session and the CC0 libraries before it
   is worth more than the 33 made in code.
7. **The speech check cannot hear the system voice say "dollars"** in either example (it reports it as a candidate on
   every film that uses that voice and that word); with a real voice the check is meaningful. Consider a per-voice
   known-words list in the profile's lexicon.
8. **User-data folders the process may not read** (a sandbox, a permission) made `check --repo` stop with a bare
   `EPERM`; sound packs now skip an unreadable folder. Other commands that scan `<user data>` should do the same, and
   `doctor` should say when the Python environment exists but cannot be run.
9. **Gated mode has never been run with a person.** The first film made with a person at the four gates will find
   what one-sentence mode cannot: how the preview, the notes and the storyboard are used.

## Phase 2, so far

- **Items 1 and 2 are done in code.** A shared 2D base (`engine/runtime/sheet.js`, with `engine/runtime/lines.js`)
  now carries every style but ink wash: paper laid per camera, transitions composed from two plates, light, air and
  subtitles. Stick-figure moved onto it (its frames unchanged except that text is now written in, which fixes labels
  appearing before they are spoken). Four styles are new: `sketchnote`, `archive` (light table), `coloured-pencil`
  and `cutaway` (line-art), each with its engine, `style.json`, `STYLE.md`, image recipe, templates, gallery art,
  tests, presets fixture and library set (seventeen new items: twelve transitions, a camera move and four recipes).
  Previews are drawn in each style (`styles/<style>/gallery.js`, `library preview --style`). Four fonts joined setup
  (Caveat, Courier Prime, Barlow Semi Condensed, Patrick Hand); an existing install fetches them with
  `scenedesk setup --yes`.
- **Example films for all four new styles are built and delivered in one-sentence mode**, and the stick-figure
  example (`styles/stick-figure/examples/sunk-cost-en`) is rebuilt and delivered after the `write`-reveal fix:
  `styles/sketchnote/examples/feynman-technique-en` (*How to Know If You Actually Understand Something*, 74.0 s),
  `styles/archive/examples/broad-street-pump-en` (*The Map That Stopped a Plague*, 77.3 s),
  `styles/coloured-pencil/examples/wood-wide-web-en` (*What Happens Under a Forest Floor*, 78.9 s), and
  `styles/cutaway/examples/four-stroke-en` (*How One Spark Becomes Motion*, 80.5 s). Every film passed all checks
  with zero failures; gates 1–4 are recorded as skipped (one-sentence mode) and **no person has watched or listened
  to any of these films**. Local macOS `say` voice audio remains ignored and excluded from the repository per Apple's
  macOS SLA. Making the cutaway example also caught and fixed three engine/check issues: `cutaway` `write` and
  `scan-line` cues now use `synth:tap` rather than the 4 s clock loop `synth:tick`, `kit.detail` draws its label in
  `ink` on a paper-filled accent box for reliable contrast, and `checks/contrast.mjs` measures a text at its actual
  screen box at the reading moment rather than the stale box from when the span opened.
- **Not done yet:** human review at gates 1–4 (and licensed or recorded voice audio before public release),
  incremental renders, drafts, master mode, the similarity check, CI golden clips, and sound pack v2.
