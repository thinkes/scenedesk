# scenedesk

[![CI](https://github.com/thinkes/scenedesk/actions/workflows/ci.yml/badge.svg)](https://github.com/thinkes/scenedesk/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Docs: CC BY 4.0](https://img.shields.io/badge/Docs-CC%20BY%204.0-lightgrey.svg)](LICENSE-DOCS)
[![Node >= 22](https://img.shields.io/badge/node-%3E%3D22-339933?logo=node.js&logoColor=white)](#requirements)
[![Styles: 15](https://img.shields.io/badge/styles-15-0f766e)](#styles)
[![Library: 114 items](https://img.shields.io/badge/library-114%20items-2563eb)](#the-library)
[![Agent Skill](https://img.shields.io/badge/agent%20skill-Claude%20Code%20%7C%20Codex%20%7C%20Antigravity-6d28d9)](skill/README.md)
[![GitHub Stars](https://img.shields.io/github/stars/thinkes/scenedesk?style=flat&logo=github)](https://github.com/thinkes/scenedesk/stargazers)
[![Last Commit](https://img.shields.io/github/last-commit/thinkes/scenedesk)](https://github.com/thinkes/scenedesk/commits/main)

**English** | [简体中文](README.zh-CN.md)

scenedesk lets an AI agent make short explainer, commercial, cinema and documentary films in code: from a topic to a
finished MP4 with narration, pictures or video clips, camera moves, transitions, cinematic grading, sound, music,
subtitles, a cover and credits.

> **Work in progress.** scenedesk is under active development, and nothing in it is stable yet.

A film is a folder: a treatment, a script, a timeline measured from the voice (or a `--bpm` beat grid for voiceless
promos), and one JavaScript module per shot, drawn in one of **15 built-in styles** across three genres — **Explainers
& Stories** (`ink-wash`, `stick-figure`, `sketchnote`, `archive`, `coloured-pencil`, `cutaway`), **Commercial Ads &
Promos** (`kinetic-type`, `editorial-lookbook`, `cinematic-postcard`, `product-demo`, `vox-collage`), and **Cinema &
Documentary** (`neon-hk`, `diorama`, `film-noir`, `documentary`) — or your own brand-forked style via
`scenedesk style fork` (see [Styles](#styles) below). One command, `scenedesk`, drives the whole chain: voice, pictures,
deterministic video clips (`scenedesk media`), animation, incremental segment rendering, sound effects, music, mixing
and mastering, subtitles, covers, checks and delivery. Every frame is a pure function of time, so a film rebuilds the
same on any machine.

## Requirements

**Supported platforms:**

- **macOS** (Apple Silicon / Intel): fully supported and tested end-to-end.
- **Linux** (x86_64 / ARM64) & **Windows via WSL2**: supported and tested on Ubuntu in CI (`espeak-ng` for local drafts).
- **Windows (native PowerShell / CMD)**: **supported** — native `.venv\Scripts\python.exe` and `PATHEXT` detection, offline Windows SAPI voice drafts via PowerShell, native browser preview, pure-Node `skill/bootstrap.mjs`, and automated Windows CI checks (WSL2 remains an optional alternative for shell workflows).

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
it with `out/LISTENING.md` before you publish it.

With no paid service set up, everything still works locally: the computer's own voice (for personal drafts on macOS;
see Licence below), pictures drawn in code and found in museums' open collections, music composed in code, and sounds
made in code.

For the agent, the rulebook starts at [AGENTS.md](AGENTS.md). For people, the documents are:

| Document | What it covers |
|---|---|
| [directing.md](docs/directing.md) | topic cards, the question chain, hooks, the treatment, the craft |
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
| `cinematic-postcard` | Cinematic postcard | travel and destination marketing films, landscape and nature showcase reels, city and tourism promos, boutique resorts and scenic journeys, golden-hour mood pieces and photo essays, quiet minimalist visual poetry | side-by-side, counting, relation-map |
| `coloured-pencil` | Coloured pencil | nature and how it works, animals and plants, the human body, the Earth, its layers and its water, weather and the seasons, life too small to see | side-by-side, counting, relation-map |
| `cutaway` | Line-art cutaway | how machines and devices work, engines, motors, pumps and turbines, buildings, bridges and structures, inside everyday objects, how energy, fluids and signals flow, inventions and how they work | side-by-side, counting, relation-map |
| `diorama` | Symmetry diorama | whimsical short stories and eccentric profiles, boutique hotel, cafe and craft brand films, storybook travelogues and miniature worlds, illustrated essays on objects, rituals and collections, symmetric tabletop flat-lay product showcases, chaptered character vignettes | side-by-side, counting, relation-map |
| `documentary` | Documentary | non-fiction mini-documentaries, biographical profiles and interviews, historical essays from archival footage, nature and field reporting, company origin and founder stories, investigative journalism and case studies | side-by-side, counting, relation-map |
| `editorial-lookbook` | Editorial lookbook | fashion and apparel drops, coffee, tea, fragrance and lifestyle goods, ceramic, furniture and craft objects, boutique hotels and architecture promos, brand origin stories, quiet luxury product showcases | side-by-side, counting, relation-map |
| `film-noir` | Film noir chiaroscuro | mystery stories and detective monologues, crime history and investigative dossiers, psychological thrillers and shadow essays, classic black-and-white cinema homages, rain-soaked urban confessionals, suspenseful case studies and reversals | side-by-side, counting, relation-map |
| `ink-wash` | Ink wash | Eastern stories, fables, people of the past, poetry, philosophy, history before photographs | side-by-side, counting, relation-map |
| `kinetic-type` | Kinetic typography | product launches and teasers, brand statements and manifestos, social media ads readable without sound, bold metrics and pricing comparisons, event announcements and promos, fast-paced feature highlights | side-by-side, counting, relation-map |
| `neon-hk` | Neon Hong Kong cinema | urban solitude and late-night memory, poetic monologues and short fiction, city mood pieces and nocturnal vignettes, nostalgic brand films and fragrance spots, essays on time, love and passing strangers, neon-lit rain-soaked visual essays | side-by-side, counting, relation-map |
| `product-demo` | Product & SaaS demo | SaaS and web app product launches, AI tools and developer workflow walkthroughs, mobile app feature tours, consumer electronics and hardware keynotes, UI before-and-after comparisons, software onboarding videos | side-by-side, counting, relation-map |
| `sketchnote` | Sketchnote | books and their ideas, methods and how-tos, talks and lectures, frameworks and mental models, learning and work habits, a summary on one page | side-by-side, counting, relation-map |
| `stick-figure` | Stick-figure explainer | modern psychology, relationships, choices and habits, everyday decisions, how groups behave, ideas that fit on a napkin | side-by-side, counting, relation-map |
| `vox-collage` | Mixed-media collage & data | editorial explainers and Vox-style journalism, brand stories with data proof, market trend breakdowns and business essays, product comparisons and buyer guides, sponsored stories with visual credibility, annual reports and infographic stories | side-by-side, counting, relation-map |
<!-- styles:end -->

## The library

<!-- library:start -->
| kind | items | by style |
|---|---|---|
| atmosphere | 6 | archive 1, cinematic-postcard 4, coloured-pencil 5, cutaway 1, diorama 2, documentary 3, editorial-lookbook 1, film-noir 3, ink-wash 6, kinetic-type 1, neon-hk 4, product-demo 1, stick-figure 4, vox-collage 1 |
| camera | 13 | archive 12, cinematic-postcard 12, coloured-pencil 12, cutaway 12, diorama 12, documentary 12, editorial-lookbook 12, film-noir 12, ink-wash 12, kinetic-type 12, neon-hk 12, product-demo 12, sketchnote 13, stick-figure 12, vox-collage 12 |
| light | 11 | archive 7, cinematic-postcard 7, coloured-pencil 7, cutaway 7, diorama 7, documentary 7, editorial-lookbook 7, film-noir 7, ink-wash 11, kinetic-type 7, neon-hk 7, product-demo 7, sketchnote 7, stick-figure 9, vox-collage 7 |
| recipe | 16 | archive 10, cinematic-postcard 10, coloured-pencil 11, cutaway 10, diorama 10, documentary 10, editorial-lookbook 10, film-noir 10, ink-wash 12, kinetic-type 10, neon-hk 10, product-demo 10, sketchnote 10, stick-figure 10, vox-collage 10 |
| sound | 33 | any 33, ink-wash 1 |
| transition | 35 | archive 7, cinematic-postcard 5, coloured-pencil 7, cutaway 6, diorama 5, documentary 5, editorial-lookbook 5, film-noir 5, ink-wash 11, kinetic-type 5, neon-hk 5, product-demo 4, sketchnote 7, stick-figure 7, vox-collage 5 |
<!-- library:end -->

`npm run gen:index` regenerates `library/index.json` and these tables. `scenedesk library gallery` makes a short
clip of every item at work (a sound: its audio and waveform) and a page to browse them.

## Tests

```sh
npm test
npm run test:py
```

## Licence

The source code is MIT licensed (see [LICENSE](LICENSE)). The documentation and example film sources are licensed under
CC BY 4.0 (see [LICENSE-DOCS](LICENSE-DOCS)). Code-synthesised sounds and scores are CC0 1.0. Third-party
dependencies, models and SIL OFL 1.1 fonts are downloaded at setup and keep their own licences (see
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)). Apple macOS `say` system voices are for personal, non-commercial
local drafts only (Apple's macOS SLA forbids redistribution) and are not included in this repository.
