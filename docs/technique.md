# Technique

How a film is built: its folder, its script and timeline, the page that draws it, and the chain from shots to a
delivered MP4. The craft is in [directing.md](directing.md) and the grammar in [film-language.md](film-language.md).

## The film folder

`scenedesk new <dir> --style <slug> --lang <code> [--profile <name>] [--preset 16:9|9:16|1:1]` makes it:

| File | What it is |
|---|---|
| `film.json` | name, title, language, style, profile, format, fps, seed, raster mode, voice, budget |
| `TREATMENT.md` | the film's idea ([directing.md](directing.md#the-treatment)) |
| `script.json` | the narration ([below](#the-script)) |
| `timeline.json` | when each line and word is spoken, made by `scenedesk timeline` |
| `film.js`, `shots/*.js` | the shots ([below](#shots)) |
| `cover.js` | the cover, in every format |
| `art/` | `manifest.json` (each picture and its provenance), `assets/`, `bible.json` |
| `voice/`, `music/`, `sound/`, `mix/` | narration, music cues and licences, placed foley and beds, stems and master |
| `review/` | checks, gates, notes, stills, `storyboard.md`; `made.json`, what each made file was made from (for `scenedesk status`) |
| `out/` | the delivery |

## The script

```json
{ "title": "The Old Man Who Lost His Horse", "language": "en",
  "chapters": [{ "id": "c1", "title": "Lost" }],
  "lines": [{ "id": "l01", "chapter": "c1", "text": "An old man lived by the frontier.",
              "marks": [{ "kind": "hook", "phrase": "lost his horse" }], "screen": ["Frontier, 2nd c. BC"], "pauseAfter": 0.6 }] }
```

Line ids are lower-case (`l01`, `intro-2`). `marks` name the hook and the key phrases, which the checks protect;
`screen` plans the on-screen text that adds what the voice does not say; `pauseAfter` holds a silence. A line of
`……` is a held beat with no voice. `scenedesk script <film> check` validates it; `print` writes `review/script.md`.

## Voice and timeline

`scenedesk voice plan <film>` chooses the voice (film.json's, the profile's, else the best available: Volcano Engine
for Chinese when its keys are set, OpenAI when its key is set, else the computer's own voice) and prints each line's
cost. `voice synth` makes the lines (cached by their text and voice, so an unchanged line is never paid for twice);
`voice import <film> <folder>` takes recordings instead. macOS system voices (`say`) are for personal, non-commercial
local drafts only (Apple's macOS SLA forbids public sharing or redistribution), so `deliver` does not archive them as
FLAC; replace them with your own recordings or a licensed voice before publishing. `scenedesk timeline <film>` trims each
line, aligns its words with faster-whisper (or uses the provider's timestamps) and lays the lines out with the gaps;
`--estimate` drafts a timeline from reading speed before any voice exists. The words it found are kept in
`voice/voice.json` beside the audio's key, so a rebuild never recognises an unchanged line again; a line cut from the
script takes its made voice with it, while a recording stays in case the line comes back.

## Anchors

Every time in a film is an anchor, so the picture follows the voice when the voice changes:

```
film.start | film.end
l02              the start of line l02           l02.end          its end
l02@horse        the start of the word "horse"   l02@horse#2      its second time
l02@horse.end+0.2  0.2 s after the word ends     l03@失马          a run of CJK characters
3.5              seconds from the start of the film
```

## Shots

`film.js` lists the shots; each shot's module draws it:

```js
import { defineFilm } from '/@scenedesk/engine/runtime/film.js';
import { presetContext, usePreset } from '/@scenedesk/engine/runtime/library.js';
import { inkWash } from '/@scenedesk/styles/ink-wash/engine/index.js';

const size = (await (await fetch('/@settings')).json()).size;
const ctx = presetContext({ from: 'l01', to: 'l03', dur: 9, size, subject: { x: 1200, y: 760 } });
defineFilm({
  style: inkWash(),
  shots: [
    { id: 's01', from: 'film.start', module: './shots/s01.js', scene: 'frontier', size: 'wide', angle: 'eye',
      camera: await usePreset('camera', 'establish-push', {}, ctx),
      light: [{ at: 'film.start', warmth: -0.2, why: 'a cold frontier morning' }],
      atmosphere: await usePreset('atmosphere', 'snowfall', { density: 0.4 }, ctx) },
    { id: 's02', from: 'l03', module: './shots/s02.js', scene: 'yard', size: 'medium', angle: 'eye',
      transition: { kind: 'ink-bloom', dur: 1.2, means: 'time', why: 'months later' } },
  ],
});
```

```js
// shots/s02.js
export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  k.mountains({ key: 'far', x: w / 2, y: h * 0.6, w: w * 1.8, h: h * 0.35, z: 2.6, tone: 0.5, color: k.tokens.indigo });
  k.house({ key: 'hut', x: w * 0.3, y: h * 0.8, h: h * 0.3, z: 1.2 });
  k.horse({ key: 'mare', x: w * 0.62, y: h * 0.86, h: h * 0.3, gait: 'walk', t: f.lt });
  k.text('label', 'A mare', { x: w * 0.62, y: h * 0.5, size: 44, role: 'label', reveal: 'write', p: f.between('l03@mare', 'l03.end') });
}
```

A shot's `f` holds `t` (film time), `lt` (the shot's clock), `p` (0→1 through the shot), `at(anchor)` and
`between(a, b)` (0→1 between two anchors, in the shot's clock), `rand(...keys)` (keyed random: never `Math.random`),
`kit`, `size`, `preset` and `labels`. A shot may also export `cues(f)` for sound events of its own.

## The kit

Shots and techniques draw only through the style's kit, so the style decides how everything looks. `kit.size` and
`kit.safe` are the frame and its safe area (lay text out from them, so it holds in every format); `kit.tokens` holds the
style's colours. Then `stroke(points, o)`, `text(id, str, o)`, `asset(name, o)` (a picture from `art/manifest.json`),
`mark(kind, o)` (arrow, circle, underline, seal, cross, bracket, dot), `wash(o)`, `path(points, o)`, `raw(fn, o)`,
`cue(type, value)`, plus the style's helpers (ink wash: `mountains`, `tree`, `rocks`, `house`, `bridge`, `wall`,
`water`, `boat`, `clouds`, `moon`, `sun`, `birds`, `grass`, `figure`, `horse`; every other style lists its own in its
`STYLE.md`; each needs a `key`). Every call takes a depth `z` (1 the subject plane; farther is paler and softer in ink
wash) and, while it is being drawn, a progress `p` or `progress`; a call that starts being drawn reports a sound event
(`brush`, `write`, `ink`, `paper`, `seal`, `tap`, or its own `sound`; an event no cue maps makes no sound, and
`sound: null` keeps a written word silent when it belongs to a thing already heard). Words and
numbers are always `kit.text`; `vertical: true` writes a column of Chinese or Japanese, one character under the next,
and its `write` reveal runs down the column. Lay several columns out right to left, one call each, so each column can be
written as its words are spoken.

Techniques: `sideBySide`, `countGrid`, `relationMap` in `techniques/` (see each `NOTE.md`).

## Keys

Camera, light, time and atmosphere change through keys at anchors: `{ at, ...values, ease?, why }`. Values reach a
key's values at its anchor, easing from the key before (`inOut`, `sine`, `in`, `out`, `settle`, `linear`, `step`).
Every key whose values differ from the one before says why.

- camera: `x`, `y` (scene units), `push` (at most the style's `maxPush`), `follow`, `drift`;
- light: `warmth`, `exposure`, `dir`, `elevation`, `relief`, `pools`, `flicker`, `back`, `dapple`, `vignette`, and
  `flash` for lightning;
- time: `rate` (0–8);
- atmosphere: `{ kind, layers: [z…], keys: [{ at, density, wind, why }], item?, source? }`.

## The page contract

A film is a page: `window.film` has `duration`, `fps`, `size`, `ready`, `render(t)` (a pure function of `t`),
`shots`, `events()` (sound events in film time), `texts(t)` (on-screen text boxes), `inspect(t)` (shot, camera,
light, assets), `keys(id)` and `subtitles`. The virtual clock makes every frame deterministic for a seed;
`scenedesk check` and the renderer read nothing else.

## Looking, previewing, rendering

- `scenedesk still <film> --at 1.5,l03@mare` writes frames to `review/stills/`.
- `scenedesk storyboard <film> [--stills]` writes `review/storyboard.md` (and `.json`): one section per shot with its
  time, the narration under it, size and angle, the camera, light, weather and time keys with their reasons, the
  transition in, the sound and music, and the words on screen (`--stills` adds a frame from the middle of each shot).
  It reads the film's own page, so it cannot disagree with the render; `deliver` writes it into `out/review/`. Read it at
  the animatic gate: it lists shots with no narration and camera moves with no reason, and gives the shot length and
  transitions a minute at a glance.
- `scenedesk preview <film> [--open]` plays the film in a browser with its sound, and takes notes
  (`scenedesk notes <film>`).
- `scenedesk render <film>` checks the page, estimates, and renders `out/picture.mp4` with a pool of workers. The film
  locks a raster mode (`gpu` or `software`) on its first render, so every later frame matches.

## Sound

Sounds are named `synth:<kind>` (made in code), `pack:<id>` (the sound pack) or `user:<id>` (your own). The style's
`sound.cues` maps events to sounds; beds come from the style's room tone and each shot's weather (or
`sound/beds.json`); music from `music/cues.json` with `music/licenses.json`. `scenedesk music compose <film> --mood calm`
writes an original score (`scenedesk build` composes it again, in its mood and seed, whenever the timeline has moved
under it); `scenedesk mix <film>` writes the stems (voice, beds, foley, music) and `mix/premaster.wav`
(`--animatic` leaves out the foley, for gate 3); `scenedesk master <film>` brings it to −14 LUFS with a true peak at or
under −1 dBTP and muxes `out/film.mp4`.

## Finishing

- `scenedesk subs <film>`: `subtitles/<lang>.srt` (burned in when the profile says so).
- `scenedesk cover <film>`: `out/cover-<format>.png` for each of the profile's formats, from `cover.js`
  (`defineCover({ style, draw(kit, f) })`).
- `scenedesk deliver <film>`: credits, subtitles, covers, every check (it stops on a failure), then `out/`
  (`<name>.mp4`, `<name>.srt`, covers, `CREDITS.md`, `LISTENING.md`, `TREATMENT.md`, `review/`) and `build.sh`.
- `scenedesk build <film> [--offline]`: timeline, render, mix, master, subtitles, covers and checks from the cached
  voice and pictures; it never makes or buys any.

## Video clips, beat grids, grading and private styles

- **Video clips (`media/`):** `scenedesk media import <film> <file> --name <id> --licence <id> [--fps N] [--audio]`
  extracts a deterministic JPEG frame sequence into `media/frames/<id>/` (and optional 48 kHz WAV into `media/audio/`)
  with provenance stored in `media/manifest.json`. Draw clips in shots with `kit.clip(name, { t, loop, fit, rate, stepPrint })`.
  Schedule native clip audio with `scenedesk media sync <film> <name> --at <sec> [--dur <sec>] [--gain <db>]`; `scenedesk mix`
  writes `mix/sync.wav` and ducks beds and music under sync windows automatically.
- **Beat-grid timelines:** for voiceless commercials or rhythmic promos, `scenedesk timeline <film> --bpm <n> --duration <s>`
  generates a beat grid so shots and tracks can anchor to `beat.1`, `bar.2`, `drop.1`, and offsets such as `bar.2+0.25`.
- **Cinematic post-processing:** `engine/runtime/grade.js` provides deterministic split-toning, monochrome, tiled film
  grain, vignette, widescreen letterboxing (`1.85` / `2.39`), foreground occlusions (`doorframe`, `blinds`, `rain-glass`),
  and optical step-printing smear. Sheet styles hook it in via `def.grade`.
- **Private style forks:** `scenedesk style fork <base> <new-slug> [--name "..."] [--genre ...] [--accent #hex]` copies
  any style into `<user data>/styles/<new-slug>/`. `scenedesk new --style <new-slug>` and the render server resolve user
  styles alongside built-in styles.
- **Incremental segment rendering:** `scenedesk render` hashes global film settings, the film's assets, the engine
  runtime, every style engine, the techniques and the library items the page can load (the repository's and the
  user's), the browser flags and encoder settings, and each segment's contributing shot modules (including upstream
  transition overlaps) into `out/.segments/`. Unchanged shots reuse their encoded `.mp4` segments bit-for-bit; a
  scenedesk update or an edited preset renders them again; pass `--no-cache` to render every segment fresh.
- **Voice direction, focus, contact sheets and vertical defaults:** script lines accept optional `delivery` (sent as
  OpenAI `instructions` or Volcano Engine `context`, keyed in the voice cache) and `speaker` (resolved in film.json
  `voices`). Camera keys accept `focus` (the sharp depth `z`, paired with the `rack-focus` preset). Music cues accept
  per-cue `duck` (dB). `scenedesk storyboard <film> --contact <seconds>` renders a contact sheet across even steps and
  cut boundaries. Vertical `9:16` films burn subtitles in by default (unless overridden) and stack `sideBySide` halves
  vertically.
