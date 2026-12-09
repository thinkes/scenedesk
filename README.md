# scenedesk

[![CI](https://github.com/thinkes/scenedesk/actions/workflows/ci.yml/badge.svg)](https://github.com/thinkes/scenedesk/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Docs: CC BY 4.0](https://img.shields.io/badge/Docs-CC%20BY%204.0-lightgrey.svg)](LICENSE-DOCS)
[![Node >= 22](https://img.shields.io/badge/node-%3E%3D22-339933?logo=node.js&logoColor=white)](#requirements)
[![Styles: 10](https://img.shields.io/badge/styles-10-0f766e)](#styles)
[![Library: 139 items](https://img.shields.io/badge/library-139%20items-2563eb)](#the-library)
[![Agent Skill](https://img.shields.io/badge/agent%20skill-Claude%20Code%20%7C%20Codex%20%7C%20Antigravity-6d28d9)](skill/README.md)
[![GitHub Stars](https://img.shields.io/github/stars/thinkes/scenedesk?style=flat&logo=github)](https://github.com/thinkes/scenedesk/stargazers)
[![Last Commit](https://img.shields.io/github/last-commit/thinkes/scenedesk)](https://github.com/thinkes/scenedesk/commits/main)

**English** | [简体中文](README.zh-CN.md)

scenedesk lets an AI agent make short explainer, commercial, cinema and documentary films in code: from a topic to a
finished MP4 with narration, pictures or video clips, camera moves, transitions, cinematic grading, sound, music,
subtitles, a cover and credits.

> **Work in progress.** scenedesk is under active development, and nothing in it is stable yet.

A film is a folder: a treatment, a script, a timeline measured from the voice (or a `--bpm` beat grid for voiceless
promos), and one JavaScript module per shot, drawn in one of **10 built-in styles** — **Explainers & Stories**
(`ink-wash`, `stick-figure`, `sketchnote`, `archive`, `coloured-pencil`, `cutaway`) and **Commercials, Benchmarks & Data Cinema**
(`kinetic-type`, `cinematic-postcard`, `evolution-arena`, `data-chronicle`) — or your own brand-forked style via
`scenedesk style fork` (see [Styles](#styles) below). One command, `scenedesk`, drives the whole chain: voice, pictures,
deterministic video clips (`scenedesk media`), animation, incremental segment rendering, sound effects, music, mixing
and mastering, subtitles, covers, checks and delivery. Every frame is a pure function of time, so a film rebuilds the
same on any machine.

## Requirements

**Supported platforms:**

- **macOS** (Apple Silicon / Intel): fully supported and tested end-to-end.
- **Linux** (x86_64 / ARM64) & **Windows via WSL2**: supported; CI runs the whole pipeline, with every test, on Ubuntu (`espeak-ng` for local drafts).
- **Windows (native PowerShell / CMD)**: **experimental**. The pieces are in place (`.venv\Scripts\python.exe` and `PATHEXT` detection, npm `.cmd` shims run without a shell, process trees ended with `taskkill`, offline Windows SAPI voice drafts, native browser preview, the pure-Node `skill/bootstrap.mjs`), and CI runs the portable tests on Windows, but the full pipeline is not yet tested there end to end: WSL2 is the tested path.

**System software:**

- Node 22 or later
- ffmpeg 6 or later, built with libx264
- Python 3.11 or later (for word alignment and the speech check)

scenedesk checks for these and says what is missing. It never installs system software. Its own pieces (a Python
environment, npm packages, a headless browser, fonts and models) go into its own folders with `setup`, which says
how much it will download and waits for `--yes`:

```sh
node cli/scenedesk.mjs doctor
node cli/scenedesk.mjs setup --yes
```

## Quick start

Install the skill in your agents:

```sh
git clone https://github.com/thinkes/scenedesk.git && cd scenedesk
node cli/scenedesk.mjs skill install    # ~/.agents/skills (Antigravity, Codex, Cursor, …) and ~/.claude/skills
```

Claude Code can also take it as a plugin: `/plugin marketplace add thinkes/scenedesk`, then
`/plugin install scenedesk@scenedesk`. See
[skill/README.md](skill/README.md) for the two entries, project installs, and how they stay up to date. Then say
one sentence:

> Make a 60-second ink-wash film about the old man who lost his horse.

The agent finds or confirms the topic, writes a treatment and a script, makes the voice, draws the pictures,
directs the shots with the library's camera moves, light, weather and transitions, composes the music, mixes and
masters the sound, checks everything that can be measured, and delivers `out/`. It spends money only within a
per-film budget you set (it asks once), and it tells you plainly that no person has watched the film yet: watch
it with `out/LISTENING.md` before you publish it. To see where a film stands at any point, and the one step that
comes next, run `node cli/scenedesk.mjs status films/<slug>`.

With no paid service set up, everything still works locally: the computer's own voice (for personal drafts on macOS;
see Licence below), pictures drawn in code and open-access/CC0 collections, music composed to the beat with bundled
CC0 concert-hall acoustic samples (`library/audio/samples/`), and bundled CC0 sounds & cinema FX (`pack:cine-*`, plus
optional private `scenedesk library audio-dir` mounting).

For the agent, the rulebook starts at [AGENTS.md](AGENTS.md). For people, the documents are:

| Document | What it covers |
|---|---|
| [directing.md](docs/directing.md) | topic cards, the question chain, hooks, voice and picture, the time budget, the treatment, the craft |
| [genres.md](docs/genres.md) | what changes in a commercial, a piece of cinema or a documentary: the brief, the premise, the sources, each genre's hook, ending and rhythm |
| [film-language.md](docs/film-language.md) | shots, cuts, transitions, camera, time, sound, light and weather |
| [library.md](docs/library.md) | presets, recipes, sounds, previews and the gallery, packs, and recording sounds |
| [technique.md](docs/technique.md) | the film folder, anchors, shots, the kit, rendering, the mix |
| [images.md](docs/images.md) | pictures drawn in code, found, generated or imported |
| [checks.md](docs/checks.md) | every check, and what only a person can judge |
| [profiles.md](docs/profiles.md) | a channel's private settings |

## Styles

<!-- styles:start -->
| style | name | topics | techniques |
|---|---|---|---|
| `archive` | Archive light table | history told from its records, evidence and how we know, events and their dates, inventions and discoveries, letters, maps and photographs, a person traced through documents | side-by-side, counting, relation-map |
| `cinematic-postcard` | Cinematic postcard | destination and travel anthems, cultural and craft brand films, architectural and landscape reels, visual match-cut teasers without narration, launch spots built on full-bleed photography | side-by-side |
| `coloured-pencil` | Coloured pencil | nature and how it works, animals and plants, the human body, the Earth, its layers and its water, weather and the seasons, life too small to see | side-by-side, counting, relation-map |
| `cutaway` | Line-art cutaway | how machines and devices work, engines, motors, pumps and turbines, buildings, bridges and structures, inside everyday objects, how energy, fluids and signals flow, inventions and how they work | side-by-side, counting, relation-map |
| `data-chronicle` | Data chronicle | historical GDP, market-cap and ranking bar chart races, multi-decade rank trajectories and rise-and-fall bump charts, two-axis scatter bubble evolutions over time, market share, energy mix and composition stream flows, one-sentence verified data stories with milestones and insights | counting, side-by-side |
| `evolution-arena` | Evolution arena | multi-faction AI model and benchmark chronicles, product and hardware generational comparisons, software, UI and graphics evolution timelines, side-by-side technical showdowns without narration, multi-era visual progress reels with 3D cold open | side-by-side, counting |
| `ink-wash` | Ink wash | Eastern stories, fables, people of the past, poetry, philosophy, history before photographs | side-by-side, counting, relation-map |
| `kinetic-type` | Kinetic typography | product launches and teasers, brand statements and manifestos, social media ads readable without sound, bold metrics and pricing comparisons, event announcements and promos, fast-paced feature highlights | side-by-side, counting, relation-map |
| `sketchnote` | Sketchnote | books and their ideas, methods and how-tos, talks and lectures, frameworks and mental models, learning and work habits, a summary on one page | side-by-side, counting, relation-map |
| `stick-figure` | Stick-figure explainer | modern psychology, relationships, choices and habits, everyday decisions, how groups behave, ideas that fit on a napkin | side-by-side, counting, relation-map |
<!-- styles:end -->

## The library

<!-- library:start -->
| kind | items | by genre | by style |
|---|---|---|---|
| atmosphere | 6 | any 6 | archive 1, cinematic-postcard 2, coloured-pencil 5, cutaway 1, data-chronicle 1, evolution-arena 1, ink-wash 6, kinetic-type 1, stick-figure 4 |
| camera | 16 | any 12, explainer 2, commercial 3, cinema 3, documentary 1 | archive 13, cinematic-postcard 15, coloured-pencil 13, cutaway 13, data-chronicle 15, evolution-arena 15, ink-wash 13, kinetic-type 15, sketchnote 14, stick-figure 13 |
| light | 11 | any 11 | archive 7, cinematic-postcard 7, coloured-pencil 7, cutaway 7, data-chronicle 7, evolution-arena 7, ink-wash 11, kinetic-type 7, sketchnote 7, stick-figure 9 |
| recipe | 31 | any 8, explainer 12, commercial 8, cinema 9, documentary 9 | archive 23, cinematic-postcard 8, coloured-pencil 24, cutaway 23, data-chronicle 9, evolution-arena 9, ink-wash 25, kinetic-type 23, sketchnote 23, stick-figure 23 |
| sound | 43 | any 43 | any 43, ink-wash 1 |
| transition | 32 | any 28, explainer 2, commercial 4, cinema 2, documentary 1 | archive 7, cinematic-postcard 4, coloured-pencil 7, cutaway 6, data-chronicle 3, evolution-arena 3, ink-wash 11, kinetic-type 5, sketchnote 7, stick-figure 7 |
<!-- library:end -->

`npm run gen:index` regenerates `library/index.json` and these tables. `scenedesk library gallery` makes a short
clip of every item at work (a sound: its audio and waveform) and a page to browse them.

## Tests

```sh
npm test
npm run test:py
```

Until `scenedesk setup` has run, a test that needs ffmpeg, the headless browser or the Python environment skips
itself and says what it needs. `SCENEDESK_REQUIRE_TOOLS=1` turns those skips into failures; CI's full-pipeline job
sets it.

## Licence

The source code is MIT licensed (see [LICENSE](LICENSE)). The documentation and example film sources are licensed under
CC BY 4.0 (see [LICENSE-DOCS](LICENSE-DOCS)). Code-synthesised sounds and scores are CC0 1.0. Third-party
dependencies, models and SIL OFL 1.1 fonts are downloaded at setup and keep their own licences (see
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)). Apple macOS `say` system voices are for personal, non-commercial
local drafts only (Apple's macOS SLA forbids redistribution) and are not included in this repository.
