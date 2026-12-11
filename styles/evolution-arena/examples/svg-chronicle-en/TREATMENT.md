# Treatment — SVG Benchmark Chronicle

**Genre:** commercial (a benchmark chronicle) · **Style:** `evolution-arena` · **Length:** 36 s at 30 fps, voiceless, on
a 100-beat grid · **Language:** English · **Music:** `chrono-pulse`

Made in one-sentence mode: no person has read, watched or listened to this film yet.

## Topic cards or brief

| Field | |
|---|---|
| Subject | three labs' models answering one prompt, `<svg> pelican riding a bicycle`, across six eras from 2024 to 2026 |
| Audience | developers and makers who follow models and like to see progress rather than read scores |
| Proposition | what this style does: versions side by side, moving, flipping together, no winner declared |
| Honesty | the pelicans are drawn by scenedesk in code to show the style at work; they are not the labs' outputs, and the film says so on screen from the first frame to the last |
| Mandatories | equal lanes, neutral colours, no scores or crowns; every version a released model at its release month |
| Platforms | 16:9 for a README and a talk; muted autoplay must still read |

## Logline

Three labs, one prompt, six eras: a pelican learns to ride a bicycle in three lanes at once, redrawn in code to show
how a side-by-side chronicle reads.

## Audience: understand / feel

Understand: how three lines of progress compare when they advance in step, era by era. Feel: the pleasure of watching
three drawings improve together, and of judging for yourself.

## Candidate structures (three)

1. **One lab at a time**, each through its six eras: three separate stories, and the comparison is lost.
2. **Three lanes in lockstep**, flipping together every two bars, with a cold open that shows the prompt. Chosen.
3. **A ranked countdown** with scores: refused by the style (no scores, no winners), and the scores would be invented.

## Chosen structure and why

The second: comparing needs the three drawings still and together, and a steady flip interval lets the eye travel
across the lanes before the next era arrives.

## Beat sheet and time budget

| Time | Beat | On screen |
|---|---|---|
| 0–4.8 s | cold open | `SVG CODING BENCHMARK · 2024 – 2026`; `36 Seconds` / `3 Labs · 6 Eras`; `An illustration redrawn in code, not model output`; three equal lab pills; a tilted window drawing the pelican's blueprint |
| 4.8–5.45 s | portal-zoom | the camera dives into the window and comes out in the arena |
| 4.8–28.8 s | eras 1 to 5 | three lanes, a flip every 4.8 s (2 bars), each lane's header naming its version and month |
| 28.8–36 s | era 6 | the last flip, held 7.2 s |

## First image, last image

First: the prompt in a window, its pelican drawing itself. Last: the three 2026 pelicans side by side, still riding.

## Voice

None. The headers carry the facts; the music carries the steps.

## References: learn / do not take

The prompt is an informal benchmark that a developer's blog made popular in 2024: ask a model for an SVG of a pelican
riding a bicycle. The film takes the prompt's idea, not anyone's results or images. Learn from side-by-side product
comparisons in general: equal frames, one variable changing at a time.

## Style and techniques

`evolution-arena`: `kit.coldOpen3D`, `kit.timelineBar` and `kit.arenaLanes`; lanes from `shots/chronicle.js`, pelicans
from `shots/pelican-renderer.js`. The side-by-side technique is the style's grammar.

## Film language

The camera holds except for the portal-zoom, which says "into the subject" (scale, chapter). Every lane advances on the
same beat; headers flip with a spring and a sheen, viewports wipe left to right. No lane is dimmed or spotlit.

## Music plan

`chrono-pulse`, bright, 100 beats a minute, no bed. A `portal` mark at 4.8 s, and a `step` mark on each flip (9.6,
14.4, 19.2, 24 and 28.8 s), where the music rings a chime.

## Facts and sources

Each header names a released model and the month it came out. The 2024–2025 entries are the labs' own launch
dates. The 2026 entries were checked on 2026-12-09: the first cut of this example had three of their months wrong
(GPT-5.4 Pro, Claude Opus 5, Claude Opus 5.5) and a "Gemini 3.8" dated June, when 3.8 came only in September and
only as a Flash model; the two newest headers now name the exact models (GPT-6 Astra, Gemini 4 Carbon):

| Version | Released | Source |
|---|---|---|
| Gemini 1.5 Pro | 2024.05 (generally available; first previewed in February) | [Vertex AI model page](https://cloud.google.com/vertex-ai/generative-ai/docs/models/gemini/1-5-pro) |
| Gemini 3.1 Pro | 2026.02 (19 February, preview) | [Google](https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-3-1-pro/) |
| GPT-5.4 Pro | 2026.03 (5 March) | [TechCrunch](https://techcrunch.com/2026/03/05/openai-launches-gpt-5-4-with-pro-and-Thinking-versions/) |
| Claude Opus 5 | 2026.07 (24 July) | [Axios](https://www.axios.com/2026/07/24/anthropic-releases-new-model-opus-5) |
| GPT-6 Astra | 2026.09 (3 September) | [Axios](https://axios.com/2026/09/03/openai-astra-gpt-6-agi-brockman) |
| Claude Opus 5.5 | 2026.09 (22 September) | [Anthropic](https://anthropic.com/news/claude-opus-5-5) |
| Gemini 4 Carbon | 2026.11 | [Google, November 2026 roundup](https://blog.google/innovation-and-ai/technology/ai/google-ai-updates-november-2026/) |

When the chronicle is extended, each new header gets a row here before it goes on screen.

## Risks

- The pelicans could be taken for the labs' outputs: the cold open's subtitle and the arena's title say they are
  redrawn, on every frame.
- Dates go stale as labs release: each new header gets a row in the table above before it goes on screen.
- Vendor names on screen: declared in `film.json` (`checks.credits.allow`), since the film is about them.

## How this film differs from the style's example

It is the style's example. A new arena film should not reuse this prompt, the three labs, or a 4.8-second flip.
