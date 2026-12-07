# Profiles

A profile is a channel's own way of making films: its voice, formats, fonts, cards, labels, gates, thresholds,
mode and budget. It is private. It lives in `<user data>/profiles/<name>/` and is never copied into a film or the
repository: a film names its profile in `film.json` (`scenedesk new <dir> --profile <name>`) and reads it from where
it lives. The repository ships one fictional example, `examples/profiles/demo-channel/`.

## Precedence

A film's settings are made from five layers, each winning over those before it:

    defaults < style < profile < film (film.json) < the instruction of the moment

So a profile changes the style's and scenedesk's defaults, a film can change its profile, and what the user says now
wins over everything.

## profile.json

Every key is optional. An unknown key is refused, so a misspelt key never passes as a setting that does nothing.

| Key | What it holds |
|---|---|
| `language` | the language of the channel's films: `en`, `zh`, `zh-CN` |
| `voice` | `{ provider, voice, settings }`: who narrates, in `language`; a film in another language does not take it |
| `presets` | the formats the channel publishes in (`16:9`, `9:16`, `1:1`); covers are drawn in each |
| `safeAreas` | per format, margins `{ top, bottom, left, right }` as a share of the frame, for the platform's buttons |
| `loudness` | `{ integrated, truePeak }`: the target in LUFS and the ceiling in dBTP (−14 and −1 by default) |
| `fonts` | the channel's fonts per language and role (`title`, `label`, `subtitle`), from `engine/fonts.json` |
| `music` | `{ policy }`: what music may be used |
| `gates` | `[{ name, description }]`: gates the channel adds to the four every film has (for example an outline gate) |
| `checks` | thresholds: `hook.maxSeconds`, `reading.cjk`, `reading.words`, `transitions.perMinute` |
| `subtitles` | `{ burnIn, maxChars }`: drawn into the picture or not; the longest line, one number or per language |
| `cards` | `{ title, end }`: shot modules in the profile folder that open and close every film |
| `labels` | `{ aiGenerated }`: the words that say the pictures are made with AI |
| `gaps` | `{ lead, line, chapter, tail }`: the pauses of the timeline, in seconds |
| `mode` | `express` (one-sentence mode, the default) or `gated` (a person decides at each gate) |
| `budget` | `{ voice, images, currency }`: what one film may spend without asking |
| `genre` | default film genre: `explainer`, `commercial`, `cinema`, or `documentary` |

The budget is the user's own decision: the example profile leaves it out, so the first one-sentence film asks for
it. A user may also set it once for every film with `scenedesk budget --voice <n> --images <n>`
([AGENTS.md](../AGENTS.md#the-workflow)).

## Cards

A card is a shot module in the profile folder (`cards/title.js`, `cards/end.js`), drawn through the style's kit like
any shot, so it looks like the film it belongs to. The timeline makes room for it: a title card before the first
line, an end card after the tail. Cards draw only text and marks, and lay themselves out from `f.size` so they hold in
every format:

```js
export function draw(f) {
  const { w, h } = f.size;
  const s = Math.min(w, h) / 1080;
  f.kit.text('card-end', 'Thank you for watching', { x: w / 2, y: h * 0.45, size: 88 * s, role: 'title' });
  if (f.labels?.aiGenerated) f.kit.text('card-end-label', f.labels.aiGenerated, { x: w / 2, y: h * 0.82, size: 30 * s, role: 'label' });
}
```

## Labels

When `labels.aiGenerated` is set, the end card can draw it (`f.labels.aiGenerated`), and the delivered MP4 carries
the same words in its comment tag, so a platform or a viewer can tell the pictures are made with AI. Set it whenever
any picture in the channel's films is generated.

## The lexicon

`lexicon.json` in the profile folder tells the voice how to say what the script writes:

```json
{ "entries": [{ "write": "AI", "say": "A I" }, { "write": "km/h", "say": "kilometres per hour" }] }
```

What is written stays in the script and the subtitles; what is said is what the voice is given. The longest match
wins. When the speech check hears a name said wrong, add it here and make the line again (the voice cache keys on
what is said, so only that line is remade).

## Private terms

`<user data>/private-terms.txt` lists, one per line, what must never appear in the repository or in a film's public
files: the channel's name, the narrator's name, local paths, links, email addresses. `scenedesk check --repo` fails
when a tracked file holds one ([checks.md](checks.md#the-repository)). The file itself is never committed.

## Making a profile

Run `scenedesk profile init <name> [--lang <code>] [--genre explainer|commercial|cinema|documentary] [--presets 16:9,9:16] [--mode express|gated] [--hook <sec>] [--burn-in] [--cards]` (`profile list` and `profile show <name>` inspect installed profiles), or create one by hand:

1. Copy `examples/profiles/demo-channel/` to `<user data>/profiles/<name>/`.
2. Edit `profile.json`; take out what you do not need. `scenedesk new <dir> --profile <name>` refuses a profile with
   an unknown key or a card file that is missing, and says which.
3. Write your cards and your lexicon.
4. Put your channel's name and anything else private in `private-terms.txt`.
