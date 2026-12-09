# AGENTS.md

scenedesk lets an agent make short explainer, commercial, cinema and documentary films in code, from a topic to a
delivered MP4 with narration, pictures or video clips, camera moves, transitions, sound, music, subtitles and a cover.
This file is the rulebook's front door: read it whole, then only the documents the router sends you to (its last
section is for work on scenedesk itself). In commands below, `scenedesk` means `node "$SCENEDESK/cli/scenedesk.mjs"`,
where `$SCENEDESK` is this folder.

## Router

| The request is about | Read |
|---|---|
| making a film (any request for a video, short, explainer, ad, story film, documentary) | this file's workflow, then [docs/directing.md](docs/directing.md) and the genre's section of [docs/genres.md](docs/genres.md) |
| the genre: a commercial's brief, a fiction's premise, a documentary's sources and ethics; each genre's hook, ending and rhythm | [docs/genres.md](docs/genres.md) |
| finding a topic ("find something to make a video about") | [docs/directing.md § Topic cards](docs/directing.md#topic-cards) |
| the camera, angles, cuts, transitions, slow motion, freezes, sound effects, light or weather | [docs/film-language.md](docs/film-language.md) |
| presets, recipes, sounds, sharing them, recording sounds | [docs/library.md](docs/library.md) |
| the film folder, script, timeline, anchors, shots, the kit, rendering, the mix | [docs/technique.md](docs/technique.md) |
| pictures: drawn in code, found in museums, generated, imported | [docs/images.md](docs/images.md) |
| a check that failed or warned | [docs/checks.md](docs/checks.md) |
| a channel's profile, cards, labels, lexicon, private terms | [docs/profiles.md](docs/profiles.md) |
| a style's look and its rules | `styles/<style>/STYLE.md` (ink wash: [STYLE.md](styles/ink-wash/STYLE.md)) |
| a technique (side by side, counting, relationship map) | `techniques/<name>/NOTE.md` |

## The workflow

Every film goes through these stages. One-sentence mode runs them all without stopping; gated mode stops at the
four gates for a person's decision.

| # | Stage | Commands | Gate |
|---|---|---|---|
| 0 | Machine | `scenedesk doctor`; `scenedesk setup --yes` only for what doctor reports missing | |
| 1 | Topic and brief | find a topic if none is given (topic cards; a commercial starts from its brief, cinema from a premise, a documentary from its sources); one round of questions, then defaults | |
| 2 | Film folder | `scenedesk new films/<slug> --style <style> --lang <code> [--genre explainer|commercial|cinema|documentary] [--profile <name>]` (the style: see Choosing the style) | |
| 3 | Treatment and script | write `TREATMENT.md`, then `script.json`; `scenedesk script <film> check`, then `print` | 1: read |
| 4 | Voice and timeline | `scenedesk voice plan <film>`; `voice synth`; `scenedesk timeline <film>` (or `--bpm <n> --duration <s>` for voiceless beat-cut spots) | |
| 5 | Pictures & clips | code-drawn scenery first; `scenedesk art find` / `take` / `import`; `scenedesk media import` / `sync` for video clips; `scenedesk art providers` (`--provider agent` + `art fulfill` for built-in agent tools, or `art plan` / `generate` via `google`, `openai`, `antigravity` CLI, `codex` CLI or `comfyui`) | 2: look |
| 6 | Animatic | shots in `film.js` and `shots/*.js` with presets; `scenedesk still`; `scenedesk storyboard <film> [--stills] [--contact <s>]` (the shot list, `review/storyboard.md`; a contact sheet); `scenedesk music compose`; `scenedesk mix <film> --animatic`; `scenedesk preview` | 3: watch and listen |
| 7 | Production | finish every shot; techniques; `scenedesk check <film>` along the way | |
| 8 | Final | `scenedesk render` (incremental segment cache in `out/.segments/`, `--no-cache` to rebuild all), `mix`, `master`, `subs`, `cover` | 4: on a phone |
| 9 | Delivery | `scenedesk deliver <film>` (every check; out/ package; `build.sh`) | |

At any point, `scenedesk status <film>` reads the film's folder and says which stages are done, what is stale, and the
one step that comes next.

**Spending.** Voice and generated pictures may cost money. Before any paid batch, `voice plan` and `art plan` print
the count and the estimate. Then:

- **one-sentence mode** (the default): `voice synth <film> --within-budget` and `art generate <film> --within-budget`
  go ahead if the batch fits the per-film budget the user set, and stop above it. A batch that costs nothing (the
  computer's own voice, a local picture provider, all cached) needs no budget. With no budget set, a paid batch
  stops once and asks: ask the user for a per-film budget for voice and pictures, then `scenedesk budget --voice <n>
  --images <n>` saves it for every later film. Never set a budget on the user's behalf.
- **gated mode**: show the person the count, the estimate and the plan hash; `--approve <hash>` only after they say
  yes.

With no provider set up, everything still works for free: the computer's own voice, pictures drawn in code and
open-access/CC0 photography, music composed in code with bundled CC0 concert samples (`library/audio/samples/`), and
bundled CC0 sounds & cinema FX (`pack:cine-*`). When the user mounts a local audio folder (`scenedesk library
audio-dir`), search it with `library search --kind sound|music` to use `user:<rel>` tracks in private films.

**One sentence to a film.** When the user gives a single sentence ("make a 60-second ink-wash film about the old man
who lost his horse"), do not stop to ask more than the brief needs: take the profile's or the defaults, choose the
structure and the devices from the library, and run stages 1–9. Look at your own frames with `scenedesk still`
before rendering, write director's notes ([docs/directing.md](docs/directing.md#looking-at-your-own-work)), and fix
what they find. At delivery, say plainly that no person has watched or listened to
the film, and point to `out/LISTENING.md`.

**Gated mode.** At each gate, show the person what the gate is for (the script; the pictures; the animatic in the
preview, with the storyboard beside it; the final film on a phone), then record their decision exactly: `scenedesk gate <film> <script|art|animatic|final>
<approved|changes> "<their words>"`. When something needs deciding, offer two or three concrete options, each with
its before and after, and mark one as recommended. Never stop at a diagnosis.

## Choosing the style

A style the user names wins. Otherwise choose from the 10 built-in styles by what the film is about, and say why in
the treatment; `scenedesk style list` gives each one's topics, and `scenedesk style fork` makes a private variant.

| The film is about | Style | Genres it serves |
|---|---|---|
| a fable, a legend, a poem, a person of the past, philosophy | `ink-wash` | explainer, cinema |
| an idea from psychology, a habit, a choice, how people behave | `stick-figure` | explainer |
| a book's ideas, a method, a talk, a framework | `sketchnote` | explainer |
| history from its records, evidence, an investigation | `archive` | documentary, explainer |
| nature, animals, the body, the Earth, the very small | `coloured-pencil` | explainer |
| how a machine, a building or a flow works | `cutaway` | explainer |
| a launch, a manifesto, an offer that must read muted | `kinetic-type` | commercial |
| a place, a craft, a season or a mood, on photographs or footage | `cinematic-postcard` | commercial, cinema |
| numbers over time: a ranking, a race, a share | `data-chronicle` | commercial, documentary |
| versions side by side: models, products, eras | `evolution-arena` | commercial |

## Library first

Before inventing a transition, camera move, light, weather, shot recipe or sound, search the library:
`scenedesk library search <words> [--kind …] [--style …] [--genre …]`; `scenedesk library gallery` shows each one at work. Use presets
in `film.js` with `usePreset()`. After a film, offer to promote the new devices worth keeping (`scenedesk library
promote`), each with what it is for and when not to use it. See [docs/library.md](docs/library.md).

## Where things live

| What | Where |
|---|---|
| a film | its folder: `film.json`, `TREATMENT.md`, `script.json`, `timeline.json`, `film.js`, `shots/`, `cover.js`, `art/`, `media/`, `voice/`, `music/`, `sound/`, `mix/`, `review/`, `out/` |
| styles | `styles/<slug>/` (`style.json`, `STYLE.md`, `engine/`, `template/`, `art/recipe.json`); private forks in `<user data>/styles/<slug>/` (`scenedesk style fork`) |
| the library | `library/<kind>/<id>/`, its index `library/index.json` (`npm run gen:index`); the user's in `<user data>/library/` |
| techniques | `techniques/<name>/` |
| user data | `$SCENEDESK_HOME` or `~/.scenedesk`: profiles (`scenedesk profile init`), private styles, credentials, prices, settings (budget), caches, the asset library, sound packs |

**Precedence**, highest first: the instruction of the moment, what the film has confirmed (`film.json`), the
profile, the style, the genre, the defaults.

## House rules

- Count and estimate before spending; never spend above the budget the user set.
- Never claim that a person reviewed, watched or listened to anything. Gates are recorded as a person decided them,
  or as skipped by one-sentence mode, never otherwise.
- Words and numbers on screen are drawn by code, never by an image generator.
- Every camera move, light change, transition and piece of music says why: what it tells the viewer.
- Read a style's example films only after the treatment is written, then compare structure, opening, signature
  shot, camera route, music and ending, so the new film does not repeat the example.
- Facts in a film are checked against sources, and pictures keep their provenance; a found picture is credited.
- A generated or staged picture that could be taken for a photograph, footage or a document of a real event is
  labelled on screen as a reconstruction for as long as it is shown, and never passes as archive. No real person's
  voice, or photographic likeness, is generated.
- A style that answers a film-maker's work borrows a grammar and what it means, never a film's scenes, characters,
  lines, posters or music.
- No private data in a film's public files; channel specifics live in the user's private profile.

## Working on scenedesk itself

- Node 22 or later, ES modules only. `npm test` (and `npm run test:py`) must pass. A test that needs a tool the machine
  lacks skips itself; `SCENEDESK_REQUIRE_TOOLS=1 npm test` fails instead, as CI's full-pipeline job does.
- Check the machine with `scenedesk doctor`. Never install system software; report what is missing.
- No private data in the repository: no channel names, voices, local paths, links, metrics or email addresses
  (`scenedesk check --repo` looks for the terms in `<user data>/private-terms.txt`).
- Secrets come from the environment or from `<user data>/credentials.json`. Never log, echo or write them.
- All code and text here are our own. Do not copy code or text from other projects.
- The skill entries that lead agent hosts here live in `skill/` (Agent Skills and Claude Code); `scenedesk skill
  install --refresh` copies an edited entry to the hosts. See [skill/README.md](skill/README.md).
