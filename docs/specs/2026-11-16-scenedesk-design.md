# scenedesk — design

Status: approved 2026-11-16 · film language and its library added 2026-11-18 (§6.14, §6.15) · renamed to `scenedesk` 2026-12-07.
Written to be published with the repository: it names no private data (channel, voice, paths, links, metrics).

## 1. What this is and why

scenedesk is an open-source skill that lets an AI coding agent direct and produce short explainer films made in code. It
works with Claude Code and with Codex.

A user names a topic. From there, the agent:

1. writes the treatment and the narration;
2. synthesises the voice;
3. has an image model paint the art;
4. animates the art in code against the measured voice;
5. checks the result with scripts.

Along the way it stops at a few points for the user to look, watch and listen.

### Why build it

We studied Lemo-Opuscar in depth and made one finished film with it: a 2:20 ink-wash explainer. It proved the core
approach:

- The voice comes first, and the picture is timed to measured speech.
- A written treatment comes before looking at example films.
- Rules are backed by measurement: reading time, per-line speech recognition, loudness.

It also showed what to do better:

- **Too many styles.** It has 99, most of them decorative, and each binds a look to a way of explaining. Several "styles"
  are really techniques: simulation, scale zoom, data stories, teardowns.
- **Image generation on the margin.** Only three styles use it. It talks to a single provider, and consistency rests on
  one reference image.
- **Rules that sprawl.** The same rules are repeated across files, and one-off notes from past films sit in documents
  read on every film. Most rules say what to avoid; few say how to make it good.
- **People review on paper.** Reviews are mostly of text. There is no animatic, so the first time anyone watches the film
  with sound, it is already finished.
- **Craft without story.** The review order covers sound, rhythm, camera and direction. Story and emotion are not in it.
- **A licence that rules out open source.** Its documents are under a non-commercial licence, so they cannot become part
  of an open-source project.

The owner makes Chinese-language knowledge videos. They want a tool others can use too, with their own channel as one
private profile among many.

### Success looks like

- A new user installs the skill and asks for an explainer in one sentence. They get a finished film (picture, voice,
  sound, subtitles, cover) in one of the six paper styles, with no further questions (the one-sentence mode, §6.1). A
  user who wants control looks, watches and listens at four points instead.
- Ready-made transitions, camera moves, shot recipes, sounds and light come from a shared library (§6.15). Users grow
  it from their own films and share it as packs.
- The owner's channel produces films with its own voice, title card, end card and rules from a private profile, without
  forking the repository.
- Every rule in the docs is either measured by a check or asked as a question in the treatment.

## 2. Goals, non-goals, anti-goals

### Goals

- **Explainer films:** knowledge, science, history, book reviews and methods. Typical length is 1–5 minutes (my call).
- **Styles:** a small family of six calm "paper" styles, each tied to the topics and ways of showing it suits. Shared
  techniques work in any style.
- **Image generation as the art department.** It paints characters, props, icons, backgrounds, animation parts and
  covers. Code animates and explains.
- **Our own renderer, written from scratch.** It is deterministic and fast and does not require a GPU. It has a scrub
  preview, incremental re-renders and pre-render checks.
- **Any spoken language, with first-class Chinese:** voice, fonts, subtitles, line breaking and reading speeds.
- **Generic presets:** 16:9, 9:16 and 1:1, with safe areas.
- **Private profiles** for channels and brands, kept outside the repository.
- **One rulebook** for both Claude Code and Codex.

### Non-goals (for now)

- Editing the user's existing footage, or cutting films from live-action archive footage.
- AI video generation as a main path. An interface slot is kept for a few hero shots later.
- **Flashy or "modern" looks:** neon, HUD, pop art, Memphis, art deco, spy titles, pixel games, game shows. The same goes
  for flashy devices, such as glitch transitions, light leaks, lens flares and whip pans (§6.14).
- **Heavy rendering:** 3D product renders, and a large style catalogue.
- Uploading or publishing to platforms, or analytics.
- A desktop app or a hosted service.

### Anti-goals (failure even if everything runs)

- **Lookalike films:** all films look alike because the agent copies the example film.
- **Unchecked rules:** documents that grow without limit, or rules nobody can check.
- **Hidden spending:** money spent on image or voice generation without a count and an estimate shown first, or beyond
  a budget the user set.
- **Unwanted data sharing:** telemetry, or any data sent to a service the user did not configure.
- **Copied code or text:** code or document text copied or translated from Lemo-Opuscar or HyperFrames, even where their
  licences would allow it.
- **Painted text:** words or numbers painted by the image model.
- **Fake evidence:** generated pictures presented as real documents or photographs.
- **False claims of review:** an agent claiming a check it cannot do, such as "I listened to it".
- **Private data in the repository:** the owner's channel name, voice, paths, links or metrics.

## 3. Constraints

- **Licence (decided).** Code is MIT. Documents and example films are CC BY 4.0.
- **Provenance.** All code and documents are ours. Lemo-Opuscar and HyperFrames are references and benchmarks only.
  Third-party libraries, fonts, sounds and music are used under licences that allow redistribution, and are credited.
- **Agents.** One `AGENTS.md` serves both agents; `CLAUDE.md` contains only `@AGENTS.md`. Both agents call the same
  command-line tool.
- **Systems** (my call):
  - Supported: macOS on Apple Silicon, and Linux, including cloud sandboxes without a GPU. Windows is best effort.
  - Requirements: Node ≥ 22, ffmpeg ≥ 6, and Python ≥ 3.11 for the speech tools.
  - The skill never installs system software; it checks for it and reports what is missing.
- **GPU optional (decided).** The renderer detects the backend. Without a GPU, the picture looks the same to the eye and
  takes longer (§5).
- **Determinism (decided).**
  - Same input, same machine and same raster mode give identical frames.
  - Across machines and modes, small differences are accepted.
  - One film is always rendered in one mode.
- **Privacy.**
  - No telemetry.
  - The only external calls go to providers the user configured.
  - Secrets come from the environment or a configuration file outside the repository, and are never logged.
- **Language.** Repository documents are in English and size-budgeted. Films are in whatever language the user wants.

## 4. Approaches considered

### 4.1 Engine and renderer

| | Approach | Outcome |
|---|---|---|
| A | Install Lemo-Opuscar alongside and use its tools | Rejected. Users would need two installs, and we would break whenever Lemo changes. Its non-commercial documents would also sit in the agent's reading path and compete with ours. |
| B | Port Lemo-Opuscar's MIT renderer and tools | Rejected by the owner: we write our own, with better algorithms. |
| C | HyperFrames (HeyGen, Apache-2.0) as the renderer | Spiked (§5). Its output matched Lemo's frames pixel for pixel and was deterministic, but it was about 30 % slower. It also adds a 111 MB dependency, has telemetry on by default, and ships film-making skills that would compete with ours. Not used; we keep its ideas. |
| D | Remotion | Companies of more than three people need a paid licence, which would pass a cost on to users. |
| E | Motion Canvas or Revideo | Styles would have to be rewritten in their model, and their communities are small. HyperFrames already covers what they offer. |
| **F** | **Our own renderer, written from scratch** | **Chosen by the owner.** |

The page contract stays "draw the frame for time t" (§6.7). If ever needed, a film could still be rendered by HyperFrames
through an adapter of about ten lines. It is not a dependency.

### 4.2 Machines without a GPU

| | Approach | Outcome |
|---|---|---|
| A | Require a GPU | Rejected: AI agents often run in cloud sandboxes that have no GPU. |
| **B** | **GPU optional, with automatic software fallback** | **Chosen by the owner.** |
| C | Keep every style light enough to run fast on a CPU | Rejected: every user would pay in picture quality for a minority case. |

### 4.3 Identical output across machines

| | Approach | Outcome |
|---|---|---|
| **A** | **Accept small differences; render each film in one mode** | **Chosen by the owner.** |
| B | Identical output everywhere | Rejected. It would need our own rasteriser for strokes and our own compositing on the CPU: a large amount of work for a difference no viewer sees. |

## 5. Evidence from the spikes

Measured on 2026-11-16 on an Apple M4 Pro with 12 CPU cores.

**Test clip:** 5 seconds of the ink-wash film (a shot change with an ink-bloom transition, calligraphy, labels and
subtitles), at 1920×1080 and 24 fps. The longer runs used 30 seconds (720 frames) of the same film. The clip is the
owner's and is not distributed.

### HyperFrames

| Check | Result |
|---|---|
| Parity | 120 of 120 frames identical to Lemo-Opuscar's own reference frames |
| Determinism | Two runs identical; MP4s byte-identical across runs and worker counts |
| Speed, 5 s clip | 4.3 s vs 3.2 s for Lemo |
| Speed, 30 s clip (4 workers) | 15.9 s vs 12.1 s for Lemo |

Lesson: the pixel check found a first frame that came out black. A seek to the time the page is already at sends no
event, so the page has to draw that frame itself on load.

### Capture methods

Our own prototype, 30 s clip, 4 workers, GPU:

| Method | Time | Notes |
|---|---|---|
| Screenshot as JPEG (q95), piped to ffmpeg | 10.6 s (68 fps) | Lemo takes 12.1 s on the same clip |
| Read raw RGBA pixels in the page, POST over HTTP | 76 s | The read itself takes 14 ms (a screenshot takes 37 ms), but moving 8.3 MB per frame out of the browser takes about 300 ms |
| Convert to YUV 4:2:0 in a shader, read back, POST | 26 s | Every value exactly equal to a float64 BT.709 limited-range reference (24 of 24 frames) |

**Colour.** Lemo-Opuscar writes full-range BT.601 tags (yuvj420p), including on the film it delivered. Our target is
limited-range BT.709 yuv420p, with every colour tag set.

**Quality.** Both pipelines encode at about 43.6 dB against the lossless frames, which is visually lossless.

### Without a GPU (software rendering)

**At first, about 25 times slower.** The whole 2:20 film would take about 35 minutes.

**Where the time went:**

| Step | Share |
|---|---|
| Uploading the 2D stroke layers into WebGL (the browser rasterises them on an emulated GPU) | 87 % |
| Shader | 12 % |
| Capture | 4 % |

Procedural noise in the paper shader accounts for only about 13 % of the time.

**The fix: draw the 2D layers on the CPU.**

- 30 s clip, including encoding: 100 s. The 2:20 film would take about 8 minutes.
- On a real GPU the same switch is slower (4.3 s instead of 2.5 s for the 5 s clip), so the renderer must follow the
  detected backend.
- CPU-drawn layers differ from GPU-drawn ones in the fine dry-brush texture: about 42.8 dB, with 5.5 % of pixels
  differing by more than 2 levels. The difference is visible only side by side and zoomed in.

## 6. The design

### 6.1 How a film gets made

**Owner's preference for every gate:** whenever a review leads to a decision, the agent offers 2–3 concrete options. Each
option shows the before and after, and one is marked as recommended. The agent never stops at a diagnosis.

| Stage | What happens | Gate |
|---|---|---|
| 1. Brief | One round of questions, then defaults. The profile fills in channel specifics. | |
| 2. Treatment | The film's idea, in one page (contents below). | |
| 3. Script | Narration lines with ids, with the hook phrase and other key phrases marked for the checks. A plan for on-screen text: labels add what the voice does not say. | **Gate 1 (read):** treatment and script |
| 4. Voice | Each line synthesised (and cached), aligned, and built into the timeline. The hook check runs. | |
| 5. Art bible | Style frame, character sheets, prop sheet and icon set. The count and cost are shown before anything is generated. | **Gate 2 (look):** the art bible |
| 6. Animatic | Storyboard frames timed to the real voice, with camera, light and time keys, the weather, and temporary music, played in the preview. Music is spotted, and each camera move is read with its reason. | **Gate 3 (watch and listen)** |
| 7. Production | Shots in code, one module per shot. Assets placed, techniques used. Notes taken in the preview; checks run all along. | |
| 8. Final | Render, foley, music, mix and master, subtitles and cover. Every check runs. A listening checklist with timecodes is prepared. | **Gate 4 (watch and listen, on a phone)** |
| 9. Delivery | Film, subtitles, covers, credits, treatment, review record, and a one-command rebuild. | |

**The treatment** contains:

- the audience, and what they should understand and feel;
- three candidate structures (the first idea is usually the style's cliché), the one chosen, and why;
- reference works: what to learn from each, and what not to take;
- the style and the techniques;
- the film language: the camera route, each shot's size and angle, each transition and what it means, the sound beds,
  the light changes, the weather, and any slow motion, time-lapse or freeze (§6.14);
- the music plan;
- the risks.

**Gates:**

- People's eyes and ears belong where only they can judge: the art, the animatic and the finished film.
- A profile can add gates, for example a topic gate, or an outline gate covering the title, the cover and the opening
  seconds.
- Example films are read only after the treatment is written. The agent then compares its plan with the example, so the
  film does not repeat it.

**Two modes (decided 2026-11-18).**
- **One-sentence mode** (`express`) is the default for new users.
  - The agent takes the defaults at the brief, picks the style, the structure and the devices from the library
    (§6.15), and runs every stage without stopping.
  - A paid batch shows its count and estimate, then goes ahead if it fits the per-film budget the user set. Above that
    budget it stops and asks. A first run with no budget asks for one, once.
  - Each gate is recorded as skipped. The delivery says plainly that no person has watched or listened to the film.
- **Gated mode** stops at the four gates above. A profile chooses it; the owner's channel uses it.

### 6.2 The rulebook (documents for the agent)

**Files:**

- **Thin skill entries:** a Claude Code plugin and a Codex skill. They find or fetch the library, check the tools, and
  hand over to `AGENTS.md`.
- **`AGENTS.md`** holds:
  - a router table (which request → what to read);
  - the workflow and the gates;
  - where things live;
  - precedence: current instruction > confirmed decisions > profile > style > defaults.

  Budget: 12 KB (my call).
- **`docs/`:** `directing.md` (the craft), `film-language.md` (cuts, transitions, camera, sound and light; §6.14),
  `technique.md` (timeline, page contract, render, sound), `images.md`, `checks.md` and `profiles.md`. Budget: 15 KB
  each (my call).

**House rules for the rulebook:**

- Each rule lives in exactly one file; other files link to it.
- Every rule says how it is checked: by a script, or by a question in the treatment.
- **Questions, not quotas.** Ask "what does this camera move tell the viewer?" rather than requiring "at least four
  camera moves".
- Examples and notes from past films live in `examples/` and stay out of always-read documents.
- Each topic has "how to make it good" (reference works, good examples) alongside "what to avoid".
- Each style's metadata lives only in `style.json`. Indexes and README tables are generated from it.
- Size budgets are enforced by a check. Going over means merging or deleting text, not adding more.

**Craft in `directing.md`:**

- **Emotion, story and rhythm come before polish** of the picture and sound. This follows Walter Murch's order for
  editing decisions.
- **Act three shows a change, not a list.** It shows the protagonist doing something new and getting a new result,
  rather than a numbered list of tips.
- **When a style fights the format, the treatment decides where each wins.** Ink-wash wants empty space; dense narration
  wants none. A typical answer: two or three passages with no narration.
- **Music is spotted at the animatic.** Decide where it plays, why, and what the chosen piece means to this audience.

**The owner's knowledge-video methods (decided).** These join `directing.md`:

- the topic card;
- the question chain that carries a viewer from one beat to the next;
- the narration pre-check;
- the rules for opening hooks.

They are rewritten in English from the method, not translated line by line. Anything tied to the owner's channel
stays in their private profile, and so does anything that traces back to Lemo-Opuscar's text.

### 6.3 Profiles (private)

- **Location:** a folder outside the repository. The default is `~/.scenedesk/profiles/<name>/`, and it can be configured.
- **Contents:**
  - `profile.json`: language, voice provider and voice, platform presets and safe areas, loudness target, fonts, music
    policy, extra gates, and check thresholds;
  - brand pieces as data plus code: title card, end card, slogans, cover templates;
  - checklists.
- **Rule:** the agent never copies profile content into the repository.
- **Example:** the repository ships one fictional example profile.

### 6.4 Styles

**The six styles** (proposed earlier; the owner kept them):

| Style | Topics | Ways of showing |
|---|---|---|
| Ink wash | Eastern stories, fables, people of the past | Hand-scroll pans, large empty space, ink-bloom transitions, stillness then one stroke |
| Stick-figure explainer | Modern psychology, relationships, choices | On white paper, shows how positions and relationships change; one accent colour; from one person to a crowd |
| Sketchnote | Books, ideas, methods | The camera follows the pen; arrows and icons grow stroke by stroke; ends on a summary page |
| Line-art cutaway | Technology, machines, how things work | Objects turn, come apart and open up, and the camera flies inside; only the path being explained is coloured |
| Coloured pencil | Nature, life, the body, the Earth | Cross-section worlds; the camera sinks underground or into the body; colour is added as the narration goes |
| Archive light table | History, evidence, events | Real material on a light table, a magnifier pressed down, reference numbers, dates and sources pinned beside it |

All six are on paper: rice paper, white paper, dot grid, drafting paper, archive. Together they form one quiet family
that does not date quickly and stays readable on a phone.

**Who draws what, in every style (my call).** Image generation paints the subjects: characters, creatures, props,
scenery and icons. Code draws the rest:

- paper and ground;
- all text and numbers;
- diagrams and technique graphics;
- simple marks such as arrows, outlines and seals;
- transitions, camera moves, light, and weather and air such as snow, rain and mist (§6.14).

**Each style folder contains:**

- `style.json`: the only metadata. It holds the name, topics, techniques, palette tokens, fonts, sound palette, light and
  atmosphere tokens, and the style's transitions with the meanings each may carry (§6.14). It also records the balance between
  code-drawn and generated art, and a cost note.
- `STYLE.md`: only the invariants, in fixed numbered sections, within 10 KB (my call).
  1. Look
  2. Motion grammar
  3. Typography
  4. Colour
  5. Image recipe
  6. Sound
  7. Techniques in this style
  8. What to avoid
  9. Checks

  Look covers paper, light, weather and grain. Motion grammar covers the camera route, shot sizes and angles, and
  transitions. Sound covers the style's beds, foley and transition sounds (§6.14).
- `engine/`: the style's code, covering the ground and paper, the compositor, lines and brushes, and transitions. It
  draws 2D layers on canvases from the engine's factory (§6.7), and uses the shared camera, light and atmosphere
  (§6.14).
- `art/`: prompt recipes, things the model must avoid, anchor images and the palette.
- `examples/`: one example film, made with our own tools on a new subject, plus its notes. Read only after the treatment.

**User styles** live outside the repository, in `~/.scenedesk/styles/`. Each records the style and library version it came
from, and a change log with one line per change: what it was, what it is now, and why.

### 6.5 Shared techniques

Any style can use these code modules:

- simulation (change a rule, watch the crowd's outcome change);
- scale zoom;
- cutaway and explode;
- counting and proportion;
- side by side;
- a relationship map that grows;
- evidence annotation;
- data charts;
- maps, with map rules (projection, borders, labels and sources).

Each module is driven by the style's tokens and comes with a short note on when it helps understanding.

### 6.6 Art department (image generation)

- **Providers sit behind one interface.** The interface generates images with references, edits and inpaints, and
  produces transparent backgrounds where the provider supports them. Phase 1 ships three providers (decided):
  - Codex's built-in image generation;
  - OpenAI's image API;
  - local generation through ComfyUI. This needs a capable local GPU and the user's own models; we ship workflows,
    never models, and each model's licence is the user's to check.

  A film can use any one of them, and the pipeline must work with whichever the user has. A provider adapter is a command with JSON in and JSON out. Credentials come only from the user's environment or
  configuration.
- **Art bible first.** The bible covers:
  - style anchors;
  - character sheets (front, side and back, several expressions, several poses);
  - a prop sheet and an icon set.

  Every later image is generated with these anchors as references. The human approves the bible at gate 2.
- **Consistency checks after every image:**
  - colour distance from the style's palette;
  - background clean or transparent;
  - OCR finds no text;
  - similarity to the anchors (the builder chooses the method).
- **Animation-ready assets.**
  - Images come as transparent PNGs.
  - Characters get a library of poses and expressions, plus simple part rigs where a character is designed in parts.
  - How parts are produced (generated separately, or cut out of a whole figure) is the first image spike in phase 1.
- **Shot size and angle.** A scene picture is drawn at the size and from the angle its shot names (§6.14). A close-up is
  a picture of its own, not a crop of a wide one. The style's image recipe turns each size and angle into words for the
  prompt.
- **Asset library.**
  - It is content-addressed and lives outside the repository (`~/.scenedesk/assets/`).
  - Each asset keeps a record: prompt, references, provider, model, size, cost, terms and date.
  - Assets are reused across films, and a per-film manifest lists what each film uses.
- **Costs.**
  - Before any batch, the user sees the number of images, what each one is for, and the estimated cost.
  - Estimates come from a price table the user can update. The actual cost is recorded whenever the provider reports it.
  - Identical requests are served from the cache, never generated twice.
  - A per-film budget stops a batch that would exceed it.
- **Words and numbers are drawn by code,** never painted by the model.
- **The code lays the paper.** The style engine composites generated assets with paper texture, light and grain, so
  images from different batches sit on the same paper.
- **Real material,** for the archive style, comes with its provenance and licence. Generated images are never presented
  as real records.

### 6.7 Timeline and page contract

**Narration comes first.**

1. Each line is synthesised and saved as audio.
2. The audio is aligned: from timestamps the voice provider returns, or otherwise from forced alignment with word
   timestamps from speech recognition.
3. The result is `timeline.json`: each line's start and end, per-character or per-word times, gaps and chapters.

Shots are placed at narration anchors (a line and a word), not at absolute times, so the picture follows when the voice
changes.

**Page contract** (`window.film`, our own design):

| Member | Meaning |
|---|---|
| `duration`, `fps`, `size` | Length in seconds, frame rate, and pixel size |
| `ready` | A promise that resolves once fonts, images and GPU warm-up are done |
| `render(t)` | Draws the frame for time `t`, synchronously, as a pure function of `t` |
| `shots` | `[{ id, start, end, module, scene, size, angle }]`: segments, incremental renders, and preview markers |
| `events()` | Sound cues `[{ t, type, shot }]` for foley, in film time even where a shot's clock is keyed |
| `texts(t)` | On-screen text boxes `[{ id, text, box }]` for the reading-time and legibility checks |
| `inspect(t)` | The camera, the light, the shot's clock and the drawn assets `[{ name, box, z }]` at `t`, for the film-language checks (§6.14) |
| `subtitles` | `[{ t0, t1, text }]` |

**Injected by the renderer before the page's scripts run:**

- a virtual clock: `Date.now`, `performance.now` and `requestAnimationFrame` follow the render time;
- a seeded `Math.random`;
- the raster mode and the seed.

**Randomness.** `render(t)` must not call `Math.random`. Styles use the engine's keyed random, seeded by shot and
element, so every frame depends only on `t`. The seeded `Math.random` exists only for code that runs while the page
loads. The determinism checks catch violations.

**Canvas factory.** Style engines get their 2D canvases from the engine's factory. This lets the raster mode move 2D
layers between the GPU and the CPU (§5).

**One module per shot.** Each shot is its own module (`shots/<id>.js`), so a change to one shot re-renders only that shot.

**Film language in the contract (§6.14).**
- A shot declares its scene, its size and angle, its camera, light and time keys at anchors, its atmosphere, and its
  transition's meaning and reason.
- Every drawn element sits at a depth `z`; 1 is the subject plane.
- At `ready`, a shot without a size or an angle is an error naming the shot. So is a camera move, light change, time
  change, atmosphere or transition without a reason.

### 6.8 Renderer

- **Browser.** Headless Chromium, driven through Playwright with a pinned version. Each worker gets its own browser.
- **Capture.**
  - The default is a JPEG screenshot (q95).
  - An optional master mode converts to YUV 4:2:0 in a shader (BT.709, limited range) and hands the frames over in binary,
    at about 27 fps measured.
  - Speeding up the master mode's hand-off (for example over a WebSocket or a CDP stream) is left to the builder.
  - Before the master mode ships, the builder must understand ffmpeg's "Truncating packet" warning seen in the raw-pixel
    runs. Frame counts and quality were correct in every run.
- **Encoding.** x264 (preset medium, CRF 14 by default), 4:2:0, BT.709, limited range, with every colour tag set.
  Hardware encoders are used only for drafts (my call).
- **Backend detection** at start-up reads the WebGL renderer string:
  - with a GPU, 2D layers stay on the GPU;
  - without one, SwiftShader renders and 2D layers are drawn on the CPU.
- **Estimate first.** Before any render longer than a minute, a few frames are rendered to estimate the time, and the
  estimate is reported.
- **One raster mode per film.** Cache keys include the mode, the browser build, the settings and the engine version.
- **Work queue.** Segments follow shots (long shots are split). Any free worker takes the next segment, and segments are
  joined without re-encoding.
- **Incremental renders.** Each segment has a fingerprint covering the shot module and its imports, the assets, the
  slice of timeline, the settings, the mode and the engine version. During a transition the segment covers every shot
  module drawn in it. Unchanged segments are reused.
- **Drafts:** half size, 12 fps, fast preset.
- **Pre-render checks:**
  - the page loads with no errors;
  - `ready` resolves within the time limit;
  - the first frame is not blank;
  - the same `t` rendered twice gives identical pixels, and so do two workers rendering the same `t`;
  - no network requests go outside the local server;
  - every font is loaded;
  - no WebGL context is lost.
- **Targets** (M4 Pro class, 1080p, 4 workers):
  - with a GPU, at least 60 fps (68 measured with the prototype);
  - without a GPU, a 2:20 film in at most 10 minutes (about 8 measured);
  - with a GPU, scrubbing the preview takes under 100 ms per frame.

### 6.9 Preview and review

- **Preview page.** A local server plus a preview page in the user's own browser, which uses their GPU. It provides:
  - live `render(t)`;
  - a scrubber with shot markers and narration lines;
  - playback with the voice, plus music and foley once mixed;
  - time and frame readout;
  - a draft toggle.
- **When live playback can't keep up,** it drops frames to stay in sync with the sound and offers a quick draft render
  (my call).
- **Notes.** Notes taken at a timestamp are saved to `review/notes.json` (time, shot, text, status). The agent reads and
  resolves them, and keeps a record of resolved notes.
- **Listening checklist.** The final film comes with specific timecodes, each saying what to listen for.

### 6.10 Sound

- **Voice.**
  - A provider interface synthesises a line and returns timestamps when the provider can. Phase 1 ships Volcano
    Engine and OpenAI speech, plus the user's own recordings (decided).
  - Each line is cached by text, voice and settings, so unchanged lines are never paid for twice.
  - Each profile can have a pronunciation lexicon.
- **Speech check.** Speech recognition (faster-whisper) runs line by line on the final mix and reports every difference
  as found. It uses the small model by default and re-checks any differing line with the medium model (my call). A homophone is never "fixed" by editing the expected text.
- **Beds, foley and transition sounds** (§6.14). Events from the picture are mapped to sounds, with rules for
  variation, spacing and sync. The sounds come from the library's sound pack (§6.15): recordings made for the project
  plus curated CC0 recordings, with sounds made in code as fallbacks. Users may add their own local library.
- **Music.** Licensed recordings, either supplied by the user or under CC licences. Music is spotted at the animatic, cut
  to story beats, ducked under the voice, and credited. A built-in instrument synthesiser is not in phase 1 (my call).
- **Mix and master.**
  - Stems: voice, beds, foley and music.
  - The loudness target comes from the profile. The default is −14 LUFS integrated, with true peak at or below −1 dBTP.
  - Levels are always measured, never assumed.

### 6.11 Text, subtitles, covers

- **Fonts** carry licences that allow redistribution (for example OFL) and are subset per film.
- **Subtitles.**
  - Line length is set per preset and per language.
  - Chinese line breaking: no punctuation at the start of a line, and words stay together.
  - Timing comes from the timeline.
  - Exported as SRT. Burning subtitles into the picture is set per profile.
- **Reading time** for on-screen text is checked using `texts(t)`, per language: characters per second for CJK, words per
  minute for alphabetic scripts.
- **Covers** are made for each preset. A check verifies text geometry, safe areas and centring.

### 6.12 Checks

Each check writes JSON results plus a summary line to `review/checks.md`. The default thresholds are mine; profiles can
override them.

| Check | Measures | Default |
|---|---|---|
| Hook timing | When the line marked as the hook finishes, from word timestamps | Reported; threshold set per profile |
| Reading time | How long each on-screen text is visible vs. its length | Per language |
| Speech | Per-line recognition of the final mix vs. the script | Differences listed, nothing auto-fixed |
| Loudness | Integrated loudness, loudness range, true peak | −14 LUFS, ≤ −1 dBTP |
| Black frames | ffmpeg `blackdetect` | None longer than 0.2 s |
| Subtitles | Overlaps, zero-length cues, line length, sync with on-screen subtitles | No errors |
| Cover | Text geometry within safe areas | Within the preset's safe areas |
| Credits | No tool or vendor credits inside the film; third-party material listed in CREDITS | grep plus a manifest |
| Images | No text (OCR), palette distance, transparency | Per style |
| Render | The pre-render checks (§6.8) | All pass |
| Colour | Stream tags: BT.709, limited range | Exact |
| Framing | Subject size on each side of a hard cut within one scene | Differs by at least 1.4× |
| Camera | Pan speed of the subject plane; every move listed with its reason | At most 1 frame width per 7 s at 24 fps |
| Transitions | How many; overlap with the hook and key phrases | At most 2 a minute; none on a key phrase |
| Sound | Peak of each foley and transition sound against its picture event; density; stings and comic sounds | 0–2 frames after; warn above 8 per 10 s; the style's sting limits, where a lightning flash counts as a sting; none on a key phrase |
| Contrast | Text against its lit background | 4.5:1 for labels and subtitles; 3:1 for titles |
| Flashes | General and red flashes in the rendered film, in each quarter of the frame | At most 3 in any second (WCAG 2.3.1) |
| Library | Every item validates; every sound is CC0 or credited CC BY; every file matches its hash | All pass |
| Size budgets | Size of each document | Within budget |

### 6.13 Packaging and layout

```
scenedesk/
├── README.md, LICENSE, AGENTS.md, CLAUDE.md (@AGENTS.md)
├── docs/            directing, film-language, technique, images, checks, profiles; specs/ for designs like this one
├── skill/           thin entries: Claude Code plugin, Codex skill
├── cli/             one command for agents: doctor, new, voice, timeline, art, preview, check, render, mix, deliver
├── engine/          page runtime (virtual clock, canvas factory, camera, light, time, atmosphere), renderer,
│                    preview server and page
├── audio/           voice adapters, alignment, beds, foley, music, mix and master
├── images/          provider adapters, art bible, asset library, consistency checks
├── checks/          one script per check
├── styles/<slug>/   style.json, STYLE.md, engine/, art/, examples/
├── techniques/<name>/
├── library/         ready-made transitions, camera moves, light, atmosphere, shot recipes; sound manifests (§6.15)
├── examples/profiles/demo-channel/   the fictional profile
└── tests/           unit tests; software-render golden clips per style (CI has no GPU)
```

**User data** lives outside the repository, under `~/.scenedesk/`: `profiles/`, `styles/`, `assets/`, `library/`,
`gallery/` and `cache/`.

**Install.** The skill entry installs the library from the repository into `~/.scenedesk/lib/` and updates it there
(my call).

**Golden clips.** They are generated and compared on the CI machine itself, because software rendering can differ
between CPU architectures.

**Setup** checks for Node, ffmpeg, Python and the headless browser. It downloads only the pinned headless browser and
the npm and pip packages, into the library's own folders.

### 6.14 Film language

*Added 2026-11-18 (decided by the owner).* Cuts, transitions, camera, time, sound, light and atmosphere form a grammar,
and the library (§6.15) supplies it ready-made. Each device has a meaning the viewer can read. It is written down with
its reason, and it is checked wherever it can be measured. Flashy devices stay out (§2).

**Shot changes.**
- The default is a hard cut.
- Shot sizes move between wide, medium, close and detail. Two shots in a row from one scene differ by at least one
  size; otherwise the cut reads as a jump (checked).
- Angles carry meaning too. Eye level is neutral; a high angle makes the subject small or exposed; a low angle makes it
  strong; a view from straight above reads as a map or a plan. Each shot names its size and angle, and the art is drawn
  that way (§6.6). A close-up is a picture of its own, on which the camera holds still or settles.
- J and L cuts: the next line's sound arrives before its picture, or the last line's sound runs on under the new
  picture. Anchor offsets already express both (§6.7).
- A match cut puts two shapes in the same place on screen to say they belong together.
- An empty shot holds on a place with no one in it, for a breath after a weighty point, with only its bed.
- A montage runs short shots together to compress time or show a process, cut on words or on beats. Each of its shots
  needs a picture, so the estimate shows what it costs.
- Cross-cutting alternates two lines of action to compare them. Each line keeps its side of the screen and its own
  light.
- Within a scene, characters keep their side of the screen (the 180-degree rule). In phase 1 this is a question in the
  treatment; a check follows in phase 2.

**Transitions.**
- A transition other than a cut means one thing: time passes, the place changes, a chapter begins, the scale changes,
  two things are linked, or two things sharply contrast.
- Each style's `style.json` lists its transitions and the meanings each may carry. A shot's transition names its
  meaning and gives its reason.
- Some kinds work in every style: the cut, the match cut, a push through an element into the next shot, and a
  foreground pass, where something near the camera, such as a branch or a bank of mist, crosses the frame and the cut
  hides behind it.
- No transition covers the hook or a key phrase, and there are at most two a minute by default (checked).

**Camera.**
- One camera serves every style. It is modelled on the multiplane camera: every drawn element sits on a layer at a
  depth `z`, with 1 as the subject plane. A pan moves near layers more than far ones, and a push-in enlarges near
  layers more than far ones.
- **Projection.** Take a layer at depth `z` and a camera at `(x, y)` with push `p`. The layer is scaled by
  `z / (z − p)` and shifted by `−(x, y) / (z − p)`. At rest, every layer appears as drawn.
- Shots declare camera keys at anchors: pan, tilt, push and pull, rise and sink, follow, scale zoom, and a faint keyed
  drift while holding still. Moves ease in and out, or settle without overshoot.
- Every move states what it tells the viewer.
- Pans stay slow enough not to judder: at most one frame width per seven seconds at 24 fps, unless the camera follows
  a subject (checked).
- Depth of field and motion blur come in phase 2. Because `render(t)` is a pure function of `t`, motion blur can
  average renders taken between frames.

**Time.** A shot can key its own clock:
- slow motion for a decisive moment, such as an ink drop falling;
- a time-lapse for passing time, with clouds, shadows and light running fast;
- a freeze, which holds the picture, a little dimmed, while code circles, points and labels.

The rate runs from 0 (a freeze) to 8 times normal speed. It eases in and out, except that a freeze may start and end at
once. The voice, the camera and the light keep film time, so the camera can keep moving through a freeze. Sound cues
map back to film time, so foley stays in sync. Every time key gives its reason.

**Sound.** Three layers sit under the voice and the music, plus accents:
- **Beds:** room tone and places (wind, rain, birds, water). A scene's bed may arrive up to a second before its
  picture, a J cut in sound.
- **Foley:** actions on screen (paper, pencil, brush, seal, ink, eraser, page turn, magnifier, light switch).
- **Transition sounds:** soft air, or paper brushing past.
- **Accents and stings:** real-instrument hits, drum rolls, swells, reveals (glockenspiel, chimes, harp), scares (a
  gong scrape, a bowed cymbal, a string stab) and comic sounds (slapstick, vibraslap, pizzicato). Code arranges them
  from instrument recordings.

Rules:
- **Stings and comic sounds follow each style's limits** (decided 2026-11-18):
  - the stick-figure explainer and sketchnote styles may use comic sounds, and up to one sting a minute;
  - the other four styles use no comic sounds, and at most two stings in a film;
  - a lightning flash, with its thunder, counts as one sting;
  - no sting covers the hook or a key phrase (checked).
- Every foley and transition sound comes from a picture event. Its peak lands 0–2 frames after the event, because
  viewers notice sound that is about 45 ms early or 125 ms late (ITU-R BT.1359).
- Variants rotate, sounds of one type keep a minimum spacing, and density is capped (checked).
- **Sources** (§6.15): the library's sound pack (recordings made for the project, plus curated CC0 recordings); sounds
  made in code, in their own right and as fallbacks; and an optional local user library, such as a purchased one, that is never copied into
  the repository or into packs.
- **Never shipped:** sounds from Pixabay, the BBC archive or Sonniss bundles. Their terms forbid standalone
  redistribution or commercial use.

**Light.** A pass in the compositor that each style opts into:
- **Paper relief:** normals from the paper's own height field, lit by a low raking light, so fibres or pencil tooth
  show.
- **Washes:** warmth and exposure, for the time of day and the mood.
- **Pools:** a soft, lamp-like pool that marks what matters.
- **Flicker:** a candle or a lamp that breathes, slowly and faintly, never a strobe.
- **Backlight:** light from behind darkens the subject toward a silhouette and rims its edge.
- **Dappled light:** the shadow of leaves or window panes over the light, drifting slowly, the way film sets use a
  cut-out in front of a lamp.
- **Vignette:** the edges darken a little, to hold the eye.
- **Lightning:** a single flash, counted as a sting.
- **Cast shadows** for layered paper, such as in the archive style (phase 2).

Light changes are keyed like the camera, each with a reason. Light never pulls text contrast below its minimum, and
nothing flashes more than three times in any second, following WCAG 2.3.1, which protects viewers with photosensitive
epilepsy (both checked).

**Atmosphere.** Weather and air, drawn by code on the camera's depth layers: falling snow, rain, falling petals or
leaves, drifting mist, rising smoke, and dust in a pool of light.
- Every particle's path is a function of time, so any frame renders on its own.
- Near particles are larger and move faster. Near layers stay sparse, so the subject stays clear.
- It follows the shot's clock: slow motion slows the rain too.
- Each style draws it in its own way. Each use says what it tells the viewer (the season, the weather, the mood) and
  brings its bed: rain comes with the sound of rain.

**Feel.** Line styles may step their drawings on twos and let lines boil. Both are keyed, so frames stay deterministic.
They arrive in phase 2, with those styles.

**Left out:**
- glitch, chromatic split, light leaks, lens flares, god rays, strobing;
- whip pans, dolly zooms, handheld shake, 3D flips, shatters;
- synthesized bass impacts, braams and risers; UI clicks and dings.

Real-instrument hits, cymbal swells and stings take their place, within each style's limits.

**How each style speaks it** (a starting point for each `STYLE.md`):

| Style | Camera and transitions | Sound | Light and air |
|---|---|---|---|
| Ink wash | Hand-scroll pans, with far layers paler and softer; ink-bloom, paper-fade, scroll | Paper, brush, seal, ink drop; wind | Dawn and dusk washes; mist, snow and falling petals; no cast shadows, because the ink is in the paper |
| Stick-figure explainer | Hard cuts, a smash cut for contrast, erase and redraw; the camera follows the group | Pencil, eraser; a quiet room | Pools only |
| Sketchnote | The camera follows the pen; page turns; a pull back to the whole page | Pen, marker, page | Desk-lamp falloff |
| Line-art cutaway | Scale zoom into the part; explode and assemble | Drafting tools, a soft mechanism | Only the path being explained is lit |
| Coloured pencil | Sink and rise through layers; a hatching wipe | Nature beds | Raking light on the pencil tooth; warm and cool by place |
| Archive light table | Slide a sheet over; move the magnifier to the next detail | Switch, glass, paper | Backlight through paper, a lens highlight, cast shadows |

**References:**
- the [multiplane camera](https://en.wikipedia.org/wiki/Multiplane_camera);
- [J and L cuts](https://www.adobe.com/creativecloud/video/discover/j-cut-and-l-cut);
- [BT.1359 tolerance windows](https://www.forasoft.com/learn/audio-for-video/articles-audio/lip-sync-itu-r-bt-1359-tolerance-windows);
- [camera panning speed](https://red.com/red-101/camera-panning-speed);
- [lighting 2D art with normal maps](https://www.gdquest.com/library/lighting_with_normal_maps);
- [WCAG 2.3.1, three flashes or below threshold](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html);
- [Pixabay terms](https://pixabay.com/service/terms/).

### 6.15 The film-language library

*Added 2026-11-18 (decided by the owner).* The library holds ready-made, tested devices: transitions, camera moves,
light, atmosphere, shot recipes and sounds. Agents pick from it instead of searching or inventing, and that is what makes a
one-sentence film possible (§6.1). Users grow it from their own films and share it as packs.

**What it holds.**

| Kind | Phase 1 (ink wash and shared) | With all six styles |
|---|---|---|
| Transition presets | about 11 | about 40 |
| Camera presets | about 12 | about 15 |
| Shot recipes | about 12 | about 20 |
| Light presets | about 11 | about 35 |
| Atmosphere presets | about 6 | about 15 |
| Sounds | about 200 (pack v1) | about 400 (pack v2) |

- A **preset** names a device with tuned parameters, such as a slow ink bloom, or a reveal that pulls back from a
  detail. Styles implement the transition kinds; presets choose and tune them.
- An **atmosphere preset** sets a shot's weather or air, and names the bed that goes with it.
- A **shot recipe** combines a camera move, a transition, light and sound into one phrase with a purpose. For example,
  "reveal": a detail pulls back to the whole scene while the wind rises and the light comes up. Recipes carry taste.

**Every item records:**
- what it is for, and when not to use it;
- the styles, moods and meanings it fits;
- its parameters, with types, ranges and defaults;
- a preview made by our own renderer;
- its source, licence and author.

Agents read a compact generated index, not every item.

**Where items live.** In the repository under `library/`, in the user's library under `~/.scenedesk/library/`, and in a
film's own `library/` folder. A film's items come first, then the user's, then the repository's.

**Sounds.**
- The project's sound pack is published as a release download and installed at setup with its SHA-256, like the
  fonts and models. Its manifest lives in the repository.
- **Categories** (decided 2026-11-18): war and ancient times; drama stings; comic sounds; the body; water and science;
  nature and weather; animals; ambience; machines, time and technology; money and numbers; paper-world foley; and
  transitions. Pack v1 holds about 10–25 sounds in each.
- **Sources for pack v1:**
  - recordings made for the project by the owner, released as CC0: paper-world foley, transition swishes, coins, an
    abacus, water, footsteps and breaths;
  - real instruments from CC0 sample libraries, [VSCO 2 CE](https://github.com/sgossner/VSCO-2-CE) and
    [VCSL](https://github.com/sgossner/VCSL): bass drum, timpani, snare rolls, gongs, cymbals, bells, horn, trombone,
    trumpet, strings, harp and comic percussion. Code arranges them into war drums, horn calls, stings, swells,
    reveals and comic sounds;
  - nature and animals from the US National Park Service sound gallery (public domain), and space from NASA (public
    domain, with no voice clips);
  - more from Freesound and Kenney, CC0 only, each licence checked on its page;
  - sounds made in code (heartbeats, bubbles, wind, rain, ticks, radio static), as sounds in their own right and as
    fallbacks.
- **Licences in the pack:** CC0, public domain (a US government work, with its source recorded), or CC BY with an
  attribution. Anything else is refused by name.
- Each sound records its layer, category, tags, takes, peak time (for sync), loudness, loop points for beds, source and
  licence.
- Recordings are credited to "scenedesk contributors", with no personal names. Raw recordings stay outside the
  repository.
- Distribution format: Opus at 128 kbps and 48 kHz (my call).

**Growing and sharing.**
- `scenedesk library search` and `show` find items by words, kind, style, mood and meaning.
- `promote` turns a film's transition, camera keys, light keys, atmosphere or a sound into a user item. It asks what the item is for
  and when not to use it.
- `pack` writes a shareable archive with a manifest, licences and hashes. `install` verifies an archive and adds it
  to the user's library, renaming clashing ids.
- Only MIT code and CC0 or credited CC BY sounds can be packed. Anything else is refused by name.
- `gallery` builds a local page where every item can be watched and heard.

**Quality bar.** Every item has a preview that passes the pre-render and film-language checks. Its "when not to use" is
written down, and it fits §6.14, so nothing flashy.

**Reference.** HyperFrames' registry showed the shape: one manifest per item, typed parameters, a preview and a
one-line install. Our items are our own.

## 7. Build order (my call)

1. **Phase 1: one film end to end, in ink wash.**
   - The engine: page runtime, capture, encoding, backend detection, work queue and pre-render checks.
   - The preview with notes.
   - The timeline from voice: Volcano Engine, OpenAI speech, and the user's own recordings.
   - The core of the image pipeline: Codex, OpenAI's image API and ComfyUI, the art bible, the asset library, costs
     and the no-text check.
   - The ink-wash style and three techniques.
   - The film-language foundation (§6.14): the shared camera with depth; shot sizes and angles; time keys (slow
     motion, time-lapse, freeze); the light pass (relief, washes, pools, flicker, backlight, dappled light, vignette,
     lightning); atmosphere (snow, rain, petals and leaves, mist, smoke, dust); transition meanings; the three sound
     layers; and six checks (framing, camera, transitions, sound sync, contrast, flashes).
   - The film-language library (§6.15): its format, search, user library, packs and gallery; the ink-wash and shared
     presets; sound pack v1 (about 200 sounds in every category).
   - The one-sentence mode (§6.1).
   - Mix and master, subtitles, cover and delivery.
   - An example film on a new subject.
2. **Phase 2.**
   - The remaining five styles and the other techniques, each with its library set.
   - Incremental renders and drafts.
   - Sound pack v2 (about 400 sounds), the master mode, and more providers.
   - Depth of field, motion blur, cast shadows, stepping on twos, line boil, and the screen-direction check (§6.14).
3. **Phase 3.**
   - Packaging polished for both agents, and the documents.
   - CI with software-render golden clips.
   - The first public release.

## 8. Calls I made

Check these while reading:

- **Scope:** films of 1–5 minutes; macOS and Linux supported, Windows best effort.
- **Gates:** four default gates (read, look, watch and listen, watch and listen); profiles add more.
- **Budgets:** `AGENTS.md` ≤ 12 KB, each `docs/` file ≤ 15 KB, `STYLE.md` ≤ 10 KB.
- **Contract and layout:** the page contract members, one module per shot, and the repository layout with a single CLI.
- **Renderer:** JPEG screenshot capture by default, the master mode as an option, hardware encoding for drafts only.
- **Check thresholds:** the defaults in §6.12.
- **Sound:** music from licensed recordings only in phase 1.
- **Images:** the first image spike settles how animation parts are made.
- **Examples:** each style's example film is on a new subject, and the owner reviews it at the same gates as any
  film. The language is English, plus one Chinese version of
  the ink-wash example to exercise the CJK paths.
- **Build order:** the three phases in §7.
- **Who draws what:** image generation paints the subjects; code draws paper, text, diagrams, marks, transitions
  and the camera (§6.4).
- **Randomness:** keyed random, no `Math.random` in `render(t)` (§6.7).
- **Speech model:** faster-whisper small by default, medium to re-check differences.
- **Install and CI:** the library installs into `~/.scenedesk/lib/`; golden clips are made on CI.
- **Film language (§6.14):**
  - the thresholds: a framing ratio of 1.4, pans of at most one frame width per 7 s at 24 fps, sound peaks 0–2 frames
    after their event, at most 2 transitions a minute, and text contrast of 4.5:1 (3:1 for titles);
  - the list of transition meanings, and the projection model;
  - the four angles; time rates from 0 to 8 times normal speed, where only a freeze starts or ends at once; a particle
    budget, with sparse near layers, for atmosphere; lightning counted as a sting; and the flash check measured over
    quarter-frame windows;
  - the sounds made in code: paper, brush, seal, ink drop, room tone, wind, rain, soft air, heartbeats, bubbles, ticks
    and radio static.
- **Library (§6.15):**
  - the item counts;
  - the order in which items resolve (film, user, repository);
  - Opus at 128 kbps for the sound pack;
  - recordings credited to "scenedesk contributors";
  - packs refuse unknown licences.
- **One-sentence mode (§6.1):** it needs a per-film budget that the user set. Without one, it asks once.
- **Sounds (§6.14, §6.15):** the line-art cutaway style joins the restrained group (no comic sounds, at most two
  stings in a film); and pack v1 holds 10–25 sounds per category.

## 9. Decisions from the review round

The builder check left four questions only the owner could answer. Their answers are now in the text:

| Question | Decision |
|---|---|
| Image providers in phase 1 | Codex, OpenAI's image API, and local ComfyUI (§6.6) |
| Voice providers in phase 1 | Volcano Engine and OpenAI speech, plus the user's own recordings (§6.10) |
| The owner's general methods | Rewritten in English and added to the director method; channel specifics stay private (§6.2) |
| Licence | Code MIT; documents and example films CC BY 4.0 (§3) |

Decided on 2026-11-18, after looking at HyperFrames' catalogue and at sound licences:

| Question | Decision |
|---|---|
| Cuts, transitions, camera, sound and light | A grammar with checks (§6.14), supplied ready-made by a library (§6.15) |
| The goal behind it | Less searching for the owner, devices that accumulate as assets, packs to share, and one-sentence films for others |
| When the library is built | Phase 1: the format, the commands, the gallery, the ink-wash and shared presets, and sound pack v1 |
| Where sounds come from | Recordings by the owner (CC0); real instruments from CC0 sample libraries, arranged by code; public-domain nature and space sounds; curated Freesound and Kenney CC0; sounds made in code; an optional local user library |
| How big the sound pack is | Pack v1: about 200 sounds covering every category; pack v2: about 400 |
| Stings and comic sounds | Made from real instruments; limits per style, enforced by the sound check (§6.14) |
| One-sentence mode | Added, and the default for new users; the owner's channel keeps the four gates (§6.1) |
| Other common film devices | All in phase 1 (§6.14): shot angles; empty shots, montage and cross-cutting; a foreground-pass transition; slow motion, time-lapse and freeze; flicker, backlight, dappled light, vignette and lightning; snow, rain, petals and leaves, mist, smoke and dust. Lightning counts as a sting, and a flash check protects viewers |

Final project name decided (2026-12-07): `scenedesk`.

## 10. Left to the builder

- Exact file formats and CLI flags.
- Library choices within the constraints.
- Check implementations and thresholds within the stated defaults.
- Error messages, test layout, and the CI provider.
- The research items: how parts are made (§6.6); the master-mode hand-off and the ffmpeg warning (§6.8); and how to
  drive Codex's built-in image generation non-interactively, if Codex is a provider.
