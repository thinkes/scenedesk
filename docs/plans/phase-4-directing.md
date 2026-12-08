# Phase 4 plan: a directing layer for every genre

A review of the skill read as a director and a screenwriter (2026-12-07), and the work that follows from it.

## The finding

The craft for explainers is sound: decisions taken in Walter Murch's order, the question chain, the hook, three
candidate structures in the treatment, questions instead of quotas, transitions that must mean something, sound in
sync with what is drawn, and the storyboard read before rendering. The ink-wash examples show it working.

Phase 3 widened scenedesk to four genres and fifteen styles, but the directing layer stayed with the ink-wash
explainer. `genre` changes four check thresholds and nothing else; the craft documents, the treatment template, the
library's descriptions, the new styles' rulebooks and the example films all assume an explainer. An agent asked for
a commercial, a piece of short fiction or a documentary is directed by an explainer's handbook.

## What the review found

| # | | Finding | Evidence | Phase |
|---|---|---|---|---|
| 1 | P0 | A genre is only thresholds: no structure, hook, ending, rhythm or voice of its own | `GENRE_CHECKS` in `lib/settings.mjs`; `docs/directing.md` opens on explainers only; the "narrative structure templates" of the phase 3 plan were not delivered | 4A |
| 2 | P0 | `docs/film-language.md` speaks for ink wash and contradicts the new styles | an ink-wash transition table; a fixed pan limit of a seventh of the frame; "left out" bans whip pans, handheld and interface clicks, while diorama uses `whip-slide`, documentary claims observational filming and product-demo clicks a cursor | 4A |
| 3 | P0 | 29 library items are tagged for all fifteen styles but described in ink-wash terms | `close-pull-back` ends on "the whole scroll at dusk", `contrast` is "signed with a seal", `turn-of-fortune` draws "a single stroke", `dusk` makes "the paper glow" | 4B |
| 4 | P0 | The nine new styles list looks and helpers, not what their grammar means; none has an example film | their `STYLE.md` files are 1.1–2.3 KB against ink wash's 7.2 KB; no `examples/`; the house rule on example films cannot be followed for them | 4B |
| 5 | P1 | The treatment template lags behind its own rules and lacks a screenwriter's core | no headings for the topic cards, film language or facts that `directing.md` asks for; no logline, beat sheet, time budget, or first and last image | 4A |
| 6 | P1 | No line-by-line direction of the voice, and one voice per film | `lib/script.mjs` lines hold text, marks, screen and pauses; `audio/voice/index.mjs` gives every line the film's one setting, though OpenAI takes `instructions` and Volcano Engine an `emotion` | 4C |
| 7 | P1 | No time budget; the same pauses in every genre | `DEFAULTS.gaps` (0.25 s between lines, 1 s at the end); the English example narrates at about 185 words a minute, fast for a fable | 4A, 4C |
| 8 | P1 | No rule for what the voice says and what the picture shows | the narration pre-check only orders them | 4A |
| 9 | P1 | Murch's order is cited only in part | emotion, story and rhythm, without eye trace, the plane of the screen and the space of the scene | 4A, 4C |
| 10 | P1 | No direction for vertical films | nothing on composing for 9:16; subtitles are not burned in by default | 4A, 4C |
| 11 | P1 | A documentary's ethics live in one recipe note | `styles/documentary/art/recipe.json` | 4A, 4C |
| 12 | P1 | Self-review in one-sentence mode is vague, and it let a late hook through | the English example's hook ends at 12.4 s against "the first five seconds"; explainers have no hook limit, so the check only reports | 4A, 4C |
| 13 | P2 | Subtitles are cut at every comma, some under a second | `engine/subtitles/cues.mjs` (`minCue` 0.8 s); a 0.78 s cue in the Chinese example | 4C |
| 14 | P2 | The music ducks 12 dB under every line, in every genre | `audio/ducking.mjs` | 4C |
| 15 | P2 | The camera has no focus | camera keys are `x`, `y`, `push`, `follow`, `drift`, though styles blur by depth | 4C |
| 16 | P2 | The entry's metadata says "explainer films", and `AGENTS.md` opens with contributors' rules | `plugin.json`, `marketplace.json`, `package.json`; `AGENTS.md` | 4A |
| 17 | P2 | A style's own genre outranks the profile's, against the stated precedence (profile above style) | `newFilm` in `lib/film.mjs` writes a non-explainer style's genre into film.json, which `loadFilm` reads before the profile's | 4C |

## Principles

- **The style decides the look; the genre decides the build.** An ink-wash film can be a commercial; a kinetic-type
  film can explain. Each document says which of the two it speaks for.
- **Describe what a device tells the viewer**, not the material it is made of: "the meaning of a detail becomes
  clear as the whole appears", not "ink spreads across the paper".
- **References, not quotas.** Ranges for shot lengths and pauses guide; the checks stay ceilings.
- **Nothing a person must judge is claimed** by a check or by the agent; the agent's own notes never stand in for a
  gate.
- **Within the budgets**: `AGENTS.md` 12 KB, each `docs/*.md` 15 KB, each `STYLE.md` 10 KB. Merge or cut; never
  split a file to get round a limit.

## Phase 4A: the rulebook

Documents and templates only; every film renders exactly as before.

1. **`docs/genres.md` (new).** For each genre: what the viewer leaves with, the spine, the hook, the ending, the
   voice, what comes before the treatment, the limits the checks apply, and a reference for shot lengths and
   pauses. Then a section each:
   - commercial: the brief (product, audience, proposition, proof, tone, mandatories, action, lengths and
     platforms), structures, the three-second hook, muted viewing, the lockup, shorter versions, claims (with the
     absolute words China's Advertising Law forbids) and rights;
   - cinema: the premise, beats joined by "but" or "therefore", a monologue that is a person thinking, the turn
     shown not said, one voice, an ending that is an image, and homage without copying;
   - documentary: the subject and the sources, the mode, real voices first, sourced facts and verbatim quotations,
     labelled reconstructions, fairness, and an ending that does not invent a closure.
2. **`docs/directing.md`.** The craft for every genre, told first for the explainer: Murch's full order; "but" and
   "therefore" in stories; the first frame as a hook; a new section on the voice and the picture; a time budget
   (characters and words a minute, the share without voice); the treatment's headings matching the template; the
   ending as a change, the last image answering the first; music that turns with the story and ends with a
   button; comparing when a style has no example; director's notes after the animatic.
3. **`docs/film-language.md`.** Limits given by genre; transitions sampled across styles instead of ink wash alone;
   eye trace across a cut; silence as a sound; a section on formats (9:16, 1:1, 16:9); "left out" for every genre,
   then by genre.
4. **`docs/checks.md`.** The hook, transitions, camera and framing checks state the genre's limits; a factual
   film's reconstructions join what only a person can judge.
5. **The treatment template** (`cli/templates/film/TREATMENT.md`): topic cards or brief, logline, audience, three
   structures, the chosen one, beat sheet and time budget, first and last image, voice, references, style and
   techniques, film language, music, facts and sources, risks, and the difference from the style's example. The
   test of a new film's headings follows it.
6. **`AGENTS.md`.** A router row for `docs/genres.md`; house rules for reconstructions in factual films and for
   homage without copying; the contributors' section moved to the end, so an agent making a film reads the
   workflow first.
7. **Metadata.** The descriptions and keywords of `plugin.json`, `marketplace.json` and `package.json` name the four
   genres; the README tables list `genres.md`.

Done when `npm test` passes (sizes, links, English, router), a new film's treatment has the new headings, and no two
documents give an agent opposite instructions for the same genre.

## Phase 4B: the library, the styles, the examples

1. **Library items.** Rewrite the purpose and avoid of the 29 shared items in terms of the viewer, not of paper and
   ink, and add a `genres` field (`explainer`, `commercial`, `cinema`, `documentary` or `any`) to the item format,
   its validation, `library search --genre` and the index. Add recipes for the genres that have none:
   - commercial: a hero reveal of the product, problem and solution side by side, a proof in one number, the end
     lockup, a montage cut on the beat;
   - cinema: shot and reverse shot, an insert of a detail, a held reaction, two people crossing without meeting;
   - documentary: an interview over the pictures it speaks of, archive matched to the present, a document
     revealed and read, an observational hold.
2. **The nine new styles' `STYLE.md`** brought to ink wash's ten sections: look, motion grammar (each device with
   what it means), typography, colour, image recipe, sound, techniques, what to avoid, checks, example films. The
   styles that answer a film-maker's work (neon Hong Kong, diorama, film noir) say what they borrow and that they
   never copy scenes, characters, lines or music.
3. **Example films**, one per new genre, made in one-sentence mode with their gates recorded as skipped: cinema in
   neon Hong Kong, a commercial in kinetic type (voiceless, on a beat grid), a documentary in the documentary style
   (museum pictures, cited).

Done when `scenedesk library validate` passes, `library search ending --genre commercial` finds the lockup before any
scroll, each new `STYLE.md` has its ten sections within 10 KB, and each example rebuilds with
`sh build.sh --offline` and passes every check.

## Phase 4C: the engine and the checks

1. **Directing the voice.** A script line may carry `delivery` (how it is said: "slower, almost a whisper") and
   `speaker` (who says it); film.json gains `voices: { <speaker>: { provider, voice, settings } }` beside `voice`,
   the narrator. Delivery becomes OpenAI's `instructions` and Volcano Engine's `context`; the computer's own voice
   ignores it and `voice plan` says so. The voice cache keys on it, so only the directed lines are made again.
   `script check` refuses a speaker with no voice.
2. **Pauses by genre.** The genre layer gains `gaps` (cinema: longer lines and a held ending; commercial: tight
   lines, a held lockup; documentary: between the two).
3. **A hook limit for explainers**, as a warning: a limit that comes from the genre warns, one the profile sets
   fails (as now). The examples are checked again.
4. **The reconstruction check.** In a documentary, or a film marked factual, a generated or staged picture on screen
   must have a visible label for as long as it is shown; the manifest's provenance, `inspect(t)` and `texts(t)`
   already hold what it needs. Described in `docs/checks.md`.
5. **A contact sheet** for the agent's notes: `scenedesk storyboard <film> --contact <seconds>` writes a grid of
   frames at an even step and on both sides of each cut.
6. **Subtitles.** Within a line, short clauses join into one cue while they fit (with a space in Chinese); the
   shortest cue becomes about 1 s.
7. **Music under the voice.** `duck` per cue in `music/cues.json`, with a default by genre.
8. **Focus.** A camera key `focus` (the depth that is sharp) and a `rack-focus` preset, previewed in the gallery.
9. **Vertical films** burn their subtitles in unless the profile or the film says otherwise.
10. **Eye trace**, explored: a warning when, across a hard cut, the subject jumps across most of the frame and the
    cut does not mean contrast.
11. **Side by side in 9:16**: the technique stacks its two halves in a vertical frame.
12. **Genre precedence**: `scenedesk new` takes `--genre`, then the profile's genre, and only then the style's.

Each lands with its tests, its documentation, and examples rebuilt where their output changes.

## Decisions

Taken on 2026-12-07, each as recommended:

| Decision | Taken |
|---|---|
| Risers, braams and whooshes in commercials | kept out in every genre: drums, swells and silence do the work, and the films keep one character |
| A hook limit for explainers | a warning after 8 s (4C); a profile can be stricter |
| The hold after an explainer's last word | 2 s (4C); the examples already hold about 2.2 s |
| Voices for the new examples | a licensed voice for the cinema and documentary examples, its cost shown first and within a budget the user sets; the commercial is voiceless |

## Status

| Phase | State |
|---|---|
| 4A the rulebook | done: `docs/genres.md`; `directing.md`, `film-language.md`, `checks.md`, `AGENTS.md`, the treatment template, the README tables and the entry metadata revised; `npm test` passes |
| 4B the library, the styles, the examples | done, but for the licensed voices: items carry `genres` (`library search --genre`, the index, a by-genre column in the README), the shared items are worded for the viewer, 13 genre recipes added (each previewed and passing its checks); the nine new `STYLE.md` have ten sections, and the styles no longer name living film-makers or publications; three examples, made in one-sentence mode: `kinetic-type/examples/scenedesk-spot` (voiceless, 120 beats), `neon-hk/examples/last-bowl` and `documentary/examples/great-wave` (four CC0 impressions from the Met, every fact sourced). On the way: voiceless beat-grid films build and deliver; a composed score follows a timeline's beat grid; recomposing keeps a cue's span; font subsets hold what a style's helpers draw; the reading check reads a counting number as one text; `checks.credits.allow` lets a film about a tool name it; the documentary style's citation bar holds 4.5:1 over a bright print. After 4C the examples were rebuilt on its timing and checks, and the spot's count of checks follows `FILM_CHECKS` (19), held by a test. Open: the two narrated examples still speak with the computer's own voice (a local draft); a licensed voice needs credentials and a voice budget from the user (estimate: $0.004 and $0.013 with OpenAI `gpt-4o-mini-tts`) |
| 4C the engine and the checks | done: per-line `delivery` and multi-speaker `voices` with cache keying and `script check` validation; per-genre `gaps` and `sound.music.duck` (with per-cue `duck`); explainer 8 s hook warning; `reconstruction` and `eye-trace` checks documented in `docs/checks.md`; `storyboard --contact <seconds>` contact sheet; subtitle short-clause joining and 1.0 s `minCue`; camera `focus` depth-of-field blur and `rack-focus` preset; vertical `9:16` default subtitle burn-in and stacked `side-by-side`; profile-over-style genre precedence; verified in `tests/phase4c.test.mjs` |

## The check after phase 4 (2026-12-08)

Every example film was rebuilt offline on the finished engine (16 films, every check passing; the seven made before
4C now record the `reconstruction` and `eye-trace` checks too), the tests and the repository checks were run, and the
code phase 4 added was read again. What it found, and what was done:

| Found | Done |
|---|---|
| A hard cut's meaning was dropped by the page, so the advice of `eye-trace` ("mark the cut as contrast") could not be followed, nor a match cut made as a plain cut | `{ kind: 'cut', means, why }` keeps its meaning (`film.shots[].cut`), read by `eye-trace` and `framing`, shown in the storyboard; the `cut` preset takes `means` and `why` |
| `reconstruction` missed generated clips (`media fulfill`), pictures made with any `--via` other than five names, and pictures drawn raw (`kit.image`, which the documentary style's `kit.footage` uses); it refused the label `Illustration` that `genres.md` gives | anything not `import`ed, or marked staged, counts; `kit.image` logs the picture as shown; the label words match the docs |
| A film whose layers name no genre (every explainer style) was given no genre: a 1 s hold at the end, not the 2 s decided, and the hook warning only through a special case | such a film is an explainer, with the explainer's pauses and checks; the special case is gone |
| `contrast` asked 4.5:1 of every text but a title, however large (a 170 px "$" failed) | large text, by size as WCAG defines it, needs 3:1 |
| `speech` added "nineteen fifty-six" up to 75, kept "four oh nine" apart, and read "97%" and "$5.83" as differences | years in pairs, numbers read digit by digit, percent and dollar signs are read as said; the false warnings are gone |
| The computer's voice with none named was cached under no voice, so a machine with another best voice reused lines in one voice and made new ones in another; three examples were made that way | the voice is named before the cache is keyed; the three examples name theirs |
| A build reused a composed score after the timeline had moved under it | the score keeps what it was composed to, and is composed again when that changes |
| Volcano Engine's 1.0 voices drop a line's delivery without a word | `voice plan` says so, and the cache does not key on it |
| `voice/plan.json` was written at every build, so a rebuilt film always showed a change | written only when the plan changes |
| The `steel-box` example: a hook line saying more than its source ("port costs" for the cost of loading), a chart with three values and no source, a drawn card labelled "PORT ARCHIVE" | "loading costs"; one sourced series (Drewry and UNCTAD, 1980–2020); the card says what it is about |
| Docs: the music's duck stated as 12 dB in every genre; the contact sheet missing from the workflow | the genre's depth; `--contact` in `AGENTS.md` and `directing.md` |

Faster: the speech check, the slowest by far, runs beside the others (a full `check` of the documentary example went
from about 31 s to 24 s), and the two long delivery tests run in parallel files.

Open, for a person to decide: a licensed voice for the narrated examples (all twelve speak in the computer's own voice,
a local draft); the ink-wash example's hook still ends at 12.4 s, over the 8 s an explainer is warned at.
