# Pictures

A film's pictures come from four places. A film can mix them.

| Source | Cost | What it is good for |
|---|---|---|
| Code-drawn art (`defineArt`, the style's scenery) | free | paper, mountains, water, mist, marks, diagrams, maps, anything a few shapes can say |
| Found pictures (`scenedesk art find`) | free | real paintings, prints and photographs from museums that release them under CC0 |
| Generated pictures (`scenedesk art plan` / `generate`) | paid or local | characters, creatures, props and scenes drawn to the film's own bible |
| Your own pictures (`scenedesk art import`) | free | photographs, drawings and documents you may use |

Every picture is kept once in the asset library (`<user data>/assets/`), with where it came from, and a film lists
the ones it uses in `art/manifest.json`. `scenedesk art list <film>` shows them, with their licences.

## Found pictures

```sh
scenedesk art find <film> "old man riding a horse" --limit 8
scenedesk art take <film> <film>/art/found/old-man-riding-a-horse 3 --name ride --role scene --fit 1920x1080
```

`find` searches three open-access collections and saves a small preview of each candidate, with its title,
artist, date, museum page and licence, in `art/found/<subject>/found.json`. Look at the previews before taking
one. `take` downloads the full picture and imports it with its provenance; `--fit` crops it to fill the frame,
and `--key` makes its paper transparent (for a figure cut out of a painting).

| Source | Collection | Licence |
|---|---|---|
| `cma` | The Cleveland Museum of Art Open Access | CC0 1.0 |
| `aic` | The Art Institute of Chicago (public-domain works) | CC0 1.0 |
| `met` | The Metropolitan Museum of Art Open Access | CC0 1.0 |

The collections are catalogued in English, so search in English. A search sends only its words to the museums
named; no key is needed. CC0 asks for nothing, but the film's credits name every museum picture anyway.

## Generated pictures

The art bible (`art/bible.json`) names what the film needs drawn: style anchors, characters (views, expressions,
poses), props, icons and scenes. `scenedesk art plan` turns it into a list of pictures in the order they must be
made, each later one using the earlier ones as references, with a prompt from the style's recipe
(`styles/<style>/art/recipe.json`), the things to avoid, a size and an estimate. Nothing is made until that exact
plan is approved:

```sh
scenedesk art providers                           # shows every path and which one is active
scenedesk art plan <film> [--provider <name>]     # prints the plan and its hash
scenedesk art generate <film> --approve <hash>    # makes that plan via API, ComfyUI or a local CLI
scenedesk art generate <film> --within-budget     # one-sentence mode: only if the plan fits the budget
scenedesk art fulfill <film> <item> <file>        # registers a bible picture made by your built-in tool
```

Every picture is read for text, checked for a clean background (cut-outs) and for its colours against the
style's palette. A picture that fails is tried again, twice at most, and every try is costed. A batch stops
before any request the film's `budget.images` cannot cover. A request that was made before is served from the
cache and never paid for twice.

### Unified image generation across agents and APIs

Because scenedesk runs inside different coding agents and on different machines, `scenedesk art` unifies three ways of
making the bible's pictures behind the same recipe, reference order, OCR check and auto-keying:

| Path | Provider | When it is used | Cost |
|---|---|---|---|
| **1. Host agent's built-in tool** | `agent` | Inside **Google Antigravity** (built-in `image-generator` subagent) or **GPT / Codex** (built-in `imagegen` tool): run `art plan <film> --provider agent`, generate each pending item in `art/plan.json` in order (passing `referenceFiles`), then register each with `art fulfill <film> <item> <file> --via antigravity` (or `--via gpt-imagegen`). | included in your agent subscription |
| **2. Local agent CLI bridge** | `antigravity`, `codex` | Inside **Claude Code** (or a shell build) where the host has no built-in image tool: `art generate` invokes your local `agy` CLI (`antigravity`) or `codex` CLI (`codex`) non-interactively and collects the PNG. | included in your CLI subscription |
| **3. Remote APIs & local servers** | `google`, `openai`, `comfyui` | Anywhere, when configured: `google` uses `GEMINI_API_KEY` or `GOOGLE_API_KEY` (Gemini image models with reference images, or `imagen-*`); `openai` uses `OPENAI_API_KEY` (`gpt-image-2.5-sunburst` by default); `comfyui` calls your local ComfyUI workflow (`config.json` `providers.comfyui.url`). | API by token / per image; ComfyUI free |

When no `--provider` or `bible.provider` is named, `art plan` picks in order: configured remote APIs (`google`,
`openai`), `comfyui`, then a working local CLI (`antigravity`, `codex`). Override models or CLI paths in
`<user data>/config.json` (`providers.google.imageModel`, `providers.openai.imageModel`, `providers.antigravity.command`,
`providers.codex.command`) and custom prices in `<user data>/prices.json` under `"images"`. You can also add an
adapter of your own at `<user data>/providers/<name>.mjs` (the stdin/stdout contract is in `images/request.mjs`).
