# The library

Ready-made film language: transitions, camera moves, light, weather, shot recipes and sounds, each with what it is
for and when not to use it. Search the library before inventing a device ([AGENTS.md](../AGENTS.md#library-first));
what each device means is in [film-language.md](film-language.md).

## Where items live

An item is a folder `<root>/<kind>/<id>/` with `item.json` and, for code, `index.js`. Three roots are searched,
first match first:

| Root | Where | What it is for |
|---|---|---|
| film | `<film>/library/` | an item changed for one film (`scenedesk library use <film> <id>` copies one in) |
| user | `<user data>/library/` | your own items and sounds, promoted or installed |
| repository | `library/` | the items that ship with scenedesk |

A film's item shadows the user's, which shadows the repository's; `scenedesk library show <id>` says which one is
used and what it shadows.

## The item format

```json
{ "id": "ink-bloom-slow", "kind": "transition", "title": "Ink bloom, slow",
  "purpose": "A blot of ink spreads and the next scene is found inside it: a long passage of time, with weight.",
  "avoid": "Between shots of one scene, in a fast run of shots, or more than about twice a minute.",
  "styles": ["ink-wash"], "genres": ["any"], "moods": [], "means": ["time", "place", "chapter"], "engine": "ink-bloom",
  "params": { "dur": { "type": "number", "default": 1.8, "min": 1.2, "max": 2.4, "help": "seconds" } },
  "tags": ["bloom", "slow"], "licence": "MIT", "author": "scenedesk contributors" }
```

- `kind`: `transition`, `camera`, `light`, `atmosphere` or `recipe`.
- `purpose` says what the device tells the viewer; `avoid` says when not to use it. Both are required: an item
  without a reason not to use it gets overused.
- `styles` lists the styles it suits (`any` for all); `means` (transitions) lists the meanings it may carry.
- `genres` lists the genres it is made for (`explainer`, `commercial`, `cinema`, `documentary`), or `any`, the default
  when it is left out. The style decides how an item looks; the genre, what it is for: an end lockup is for
  commercials in every style.
- `params` are typed (`number`, `string`, `boolean`, `enum`, `json`) with a default; numbers may have `min` and
  `max`. A recipe lists the items it `uses`; an atmosphere may name its `bed`.
- `index.js` exports `apply(params, ctx)`, a pure function returning keys, a transition, or a recipe's shots.
- `scenedesk library validate` checks every item; the tests run it on the repository's.

## Searching

```sh
scenedesk library search "time passing" --kind transition --style ink-wash
scenedesk library search ending --genre commercial
scenedesk library search rain --kind sound
scenedesk library show ink-bloom-slow
```

Search ranks by the title, the id, the tags and the purpose, and filters by `--kind`, `--style`, `--genre`, `--mood`
and `--means`; with `--genre`, an item made for that genre comes before one made for any. Agents read the compact index (`library/index.json`, made by `npm run gen:index`), never every item
folder. Sounds are listed by the name a cue uses (`pack:rain-bed`, `user:bowl-strike`).

## Previews and the gallery

To see an item before choosing it, make its preview: a five-second clip of it at work, with its defaults, on its
style's code-drawn test art (`styles/<style>/gallery.js`, with the harness in `library/gallery/`). In ink wash a
transition runs between a boat on a river and a hut under a pine; each style has its own pair of pictures; a camera
move, a light or the air acts on a long view with near and far layers; a recipe plays its shots in order, with its
marks, titles and counts. A sound's preview is its audio and a waveform.

```sh
scenedesk library preview ink-bloom-slow        # one item: prints the clip and its poster
scenedesk library preview reveal --style cutaway # a shared item, in another of its styles
scenedesk library gallery --style sketchnote     # every item of one style (ink wash by default), then the page
scenedesk library gallery --kind camera,light    # some kinds only
```

The gallery page, `<user data>/gallery/index.html`, shows a grid by kind: clips play while the pointer is over them,
a sound plays on a click, and each tile has the item's title, what it is for, when not to use it, its parameters,
its licence and the line to copy into `film.js`. Previews are kept in `<user data>/cache/previews/` under a
fingerprint of everything that makes them (the item's files and the code they import, the engine, the style, the
techniques, the gallery's film and scene, or a sound's audio): the first gallery takes a few minutes, later ones
make only what changed. Each preview passes the pre-render checks and the framing, camera, transition and flash
checks; a check a preview fails is shown on its tile. A person choosing devices with an agent can open the page;
an agent chooses from the index and `library show`, and looks at a poster when it needs to. A preview is drawn in
the style asked for (`--style`), else in the first of the item's own styles; every style with a `gallery.js` can be
previewed. A new style adds its own `gallery.js`, drawing a long view (`scene=scroll`), the picture a transition
leaves (`a`) and the one it arrives at (`b`), with what `library/gallery/parts.js` asks for (marks, a title, a
count, a comparison).

## Using presets

In `film.js`, a preset becomes keys at the shot's anchors:

```js
import { presetContext, usePreset } from '/@scenedesk/engine/runtime/library.js';
const ctx = presetContext({ from: 'l04', to: 'l06.end', dur: 8, size, subject: { x: 1240, y: 700 } });
const shot = {
  id: 's03', from: 'l04', module: './shots/s03.js', size: 'wide', angle: 'high',
  camera: await usePreset('camera', 'reveal-pull', { amount: 0.1 }, ctx),
  light: await usePreset('light', 'dusk', {}, ctx),
  atmosphere: await usePreset('atmosphere', 'falling-petals', { density: 0.3 }, ctx),
  transition: await usePreset('transition', 'ink-bloom-slow', { means: 'time' }, ctx),
};
```

`ctx` tells the preset where the shot starts and ends (anchors), how long it is, the frame size and where its
subject is. `ctx.at(dt)` makes an anchor `dt` seconds into the shot. Missing parameters take their defaults; a value
out of range is an error that names the parameter. Every key a preset returns carries its `why`, so the camera check
can list it; change the `why` when the film gives the move a more exact reason.

## Using recipes

A recipe is a short sequence of shots with their camera, light, weather and sound: an establishing opening, a pillow
shot, a reveal, a montage, a cross-cut, a freeze to annotate, a turn of fortune, a new chapter. Each genre has its
own ([genres.md](genres.md)): for a commercial, a hero reveal, problem then solution, a proof in one number, a montage
on the beat and the end lockup; for cinema, shot and reverse shot, an insert, a held reaction and two people
crossing; for a documentary, an interview over the pictures, then and now, a document read and an observational
hold. `apply` returns its shots as a plan (sizes, angles, seconds, the presets it uses, the sound), which you write
into `film.js` with the film's own drawings:

```sh
scenedesk library show pillow-shot
```

Recipes are starting points, not quotas: use one where its purpose matches the moment, and leave it out otherwise.

## Promoting

After a film, offer to keep the devices that worked:

```sh
scenedesk library promote <film> s04:camera --id slow-rise --title "Slow rise" \
  --purpose "Lift from the ground to the peaks: the subject's hope." --avoid "Twice in a film; it stops meaning anything."
scenedesk library promote --sound ~/recordings/bowl.wav --id bowl-strike --layer accent --licence own-cc0
```

A shot's camera, light, weather or transition becomes an item in the user library that reproduces it: its keys,
timed from the shot's start, become the item's parameter defaults. A sound goes into `<user data>/library/sound/<id>/`, where cues name it as
`user:<id>`. Both need a purpose and a reason to avoid them (items) or a licence (sounds). Promote into the
repository only what is general, carries no film's private detail, and was made here.

## Packs

```sh
scenedesk library pack slow-rise bowl-strike --out ~/share/my-devices.scenedesk-pack
scenedesk library install ~/Downloads/my-devices.scenedesk-pack
```

A pack is a zip of items and sounds with a manifest that holds the SHA-256 of every file. Installing verifies every
hash and every licence, and installs into the user library; an id that is already taken is installed as
`<id>~<pack>`. Nothing in a pack runs when it is installed; an item's code runs only when a film uses it.

## Licences

| What | Allowed |
|---|---|
| items (code) | MIT |
| sounds | CC0-1.0; public domain with the url of its page; CC BY 4.0 with its attribution (credited in the film) |

Never ship sounds whose terms forbid standalone redistribution or commercial use, or sounds from a purchased
library: those stay in the user's own folder (`user:` names) and never go into a pack or the repository.

## The sound pack

Cues name sounds by where they come from:

| Name | Where it comes from |
|---|---|
| `synth:<kind>` | made in code on the spot: paper, brush, seal, ink, tap, room, wind, rain, air, heartbeat, bubble, tick, static, thunder, gong, bell, drum, coin, abacus, bird, hooves, beep, boing |
| `pack:<id>` | built-in CC0 sound packs: `scenedesk-v1` (33 synth sounds rendered on the spot) and `scenedesk-cinema-v1` (`library/sounds/scenedesk-cinema-v1/`, 10 cinema FX: `cine-whoosh-fast`, `cine-whoosh-deep`, `cine-sub-drop`, `cine-riser-4s`, `cine-impact-hit`, `cine-gong-swell`, `cine-chime-shimmer`, `cine-wind-dawn`, `cine-sub-whoosh`, `cine-step-chime`; plus 17 VSCO-2-CE concert-hall samples in `library/audio/samples/` powering `anthem` & `chrono-pulse` scores) |
| `user:<id>` | your own: promoted or installed, a folder `<user data>/sounds/<id>/` of takes, or a relative path inside your local audio folder (`scenedesk library audio-dir <folder>`) |

If you keep your own sound and music collection in a folder on your machine, point scenedesk at it once instead of
copying it into `<user data>` or the repository:

```sh
scenedesk library audio-dir ~/audio              # saved in <user data>/settings.json (or set SCENEDESK_AUDIO_DIR)
scenedesk library search whoosh --kind sound     # lists user:sfx/… [local] alongside pack:…
scenedesk library search strings --kind music    # lists user:music/… [local] for `scenedesk music add`
```

If `<folder>/INDEX.json` exists (`{ files: [{ path, category, subcategory, group, tags }] }`), search reads it;
otherwise it walks the folder's audio files. Cues and beds name a file or take folder as `user:<relative-path>` (DC
removed, beds levelled and made to loop without a click, foley high-passed and levelled so its peak lands on the
frame), and `scenedesk music add <film> user:<relative-path> …` copies one track into the film with its licence. The
folder's own path stays in `<user data>/settings.json` and is checked by `scenedesk check --repo` so it never enters
version control; example films in the repository use only `synth:` and `pack:` sounds.

Recordings join the pack through a list:

```sh
scenedesk library build-sounds ~/recordings --list list.json --name scenedesk-v2
```

```json
[{ "id": "paper-slide-long", "category": "paper-foley", "layer": "foley", "files": ["paper-slide-long.wav"],
   "tags": ["paper", "slide"], "styles": ["any"], "licence": "CC0-1.0", "source": "recorded for scenedesk",
   "author": "scenedesk contributors" }]
```

Each file is split into takes on its silences and trimmed; DC is removed and foley high-passed at 40 Hz; foley is
levelled to a peak of −6 dBFS and beds to −26 dBFS RMS, made to loop without a click, and nothing passes −1 dBTP.
Each take's loudest moment is measured, so its peak can land on the frame. **A take in which words can be heard is
refused**, so no voice from a home recording ends up in a pack. Layers are `bed`, `foley`, `transition`, `accent`,
`sting` and `comic`; categories include paper and foley, nature and weather, animals, ambience, water and science,
body, money and numbers, machines, ancient war, stings, comic sounds and transitions.

## Recording sounds for the pack

Anyone can add sounds to the pack. A phone in a quiet, soft room is enough.

**The phone.** Record lossless or WAV at 48 kHz (on an iPhone, set Voice Memos' audio quality to lossless). Turn off
noise reduction and enhancement, and switch to flight mode so no call, notification or signal buzz gets in.

**The room.** Small and soft: a bedroom or a wardrobe, with curtains, a bed or clothes, not a bare room or a
bathroom that echoes. Turn off air conditioning, fans and humidifiers, close the window, keep away from the fridge.
A wooden table sounds better than glass or metal.

**You.** Take off watches, bracelets and rings; wear clothes that do not rustle. Do not speak, and never say a name:
a take with a voice in it is refused, which also keeps your privacy.

**Distance and level.** Keep the microphone (on a phone, its bottom edge) 15–30 cm from the sound, at the same
distance and angle all session. Record the loudest sound first (a seal pressed down, a book closed) and listen back:
if it distorts, move the phone away.

**Takes.** One sound per file, named by its id (`paper-slide-long.wav`). About five takes of each, with two seconds
of silence between them, so the tool can split them; vary each take a little (speed, pressure), because films rotate
takes and identical ones sound mechanical. Listen back after each group.

**Room tone.** Before and after the session, record a minute of the room with nothing happening and nobody moving.
It becomes the bed that sits under a film's quiet passages.

**What is wanted.** Paper (picked up, put down, slid, rustled, folded, a page turned), writing (pencil, eraser,
pen, marker), the brush (a stroke, ink on the stone, a drop of water, the brush rinsed), a seal pressed, a ruler, a
magnifier set down, a lamp switch, a cloth; and outdoors, when it is quiet, wind, rain on a window, birds at dawn
and water.

**The licence.** Sounds you record for the pack are given under CC0, so anyone may use them without asking. Record
only sounds you made yourself, in a place where you may record, with no music, voices or broadcasts in the
background.
