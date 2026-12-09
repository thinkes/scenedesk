# Genres

A film's genre decides what it is for and how it is built; its style decides how it looks. The two are chosen
apart: an ink-wash film can be a commercial, and a kinetic-type film can explain. Precedence for the genre is
`--genre` in film.json, then the profile's `genre`, then the style's `genre`, else `explainer`. The craft
in [directing.md](directing.md) and the grammar in [film-language.md](film-language.md) hold in every genre; this
page says what changes. The library's recipes made for a genre come first in
`scenedesk library search <words> --genre <genre>`.

## At a glance

| | Explainer | Commercial | Cinema | Documentary |
|---|---|---|---|---|
| The viewer leaves with | an answer they did not have | one idea, and what to do next | a feeling, and an image to keep | something true, seen closer |
| The spine | a chain of questions | one proposition, proved | a person who wants, meets resistance and chooses | a question pursued through evidence and people |
| The hook | the question, or the turn | the problem, the product or a surprise | an image or a line that makes a person matter | the strongest true moment or document |
| The ending | the answer, shown as a change | the brand and the action, held | an image, often left open | what was found, and what is still open |
| The voice | a narrator, one breath a line | few words, the key ones on screen too | a monologue, with silence around it | real voices first; narration bridges them |
| Before the treatment | [topic cards](directing.md#topic-cards) | [the brief](#commercial) | [the premise](#cinema) | [the subject and the sources](#documentary) |

The checks apply the genre's limits; a style, the profile or film.json may change them under `checks`:

| Check | Explainer | Commercial | Cinema | Documentary |
|---|---|---|---|---|
| the hook ends by (`hook.maxSeconds`) | 8 s (warns; profile fails) | 3.5 s | no limit: reported | 6 s |
| non-cut transitions a minute (`transitions.perMinute`) | 2 | 15 | 3 | 2.5 |
| fastest pan, in frame widths a second (`camera.maxPanShare`) | 1/7 | 0.45 | 0.25 | 0.2 |
| the longest the picture may stand still (`stillness.maxSeconds`, warns) | 6 s | 3 s | 10 s | 8 s |
| size change across a hard cut in one scene (`framing.minRatio`) | 1.4× | 1.25× | 1.3× | 1.35× |

Rhythm, as a reference and never a quota. `scenedesk storyboard` gives a film's average shot; that the lengths vary
matters as much as the average.

| | Explainer | Commercial | Cinema | Documentary |
|---|---|---|---|---|
| a usual shot | 3–6 s | 1.5–3 s | 3–8 s | 4–8 s |
| the pause after a line | 0.25–0.6 s | 0–0.3 s | 0.6–1.5 s | 0.4–0.8 s |
| the hold after the last word | 2–3 s | the lockup, 2 s or more | 3–5 s | 2–4 s |

A pause is `pauseAfter` on a line; for the whole film, each genre supplies default `gaps` (`line`, `chapter`, `tail`)
and music ducking (`sound.music.duck`), overridable in film.json, the profile or per cue (`duck` in `music/cues.json`).

## Explainer

The default, and what [directing.md](directing.md) describes in full: topic cards, a chain of questions from the hook
to an answer shown as a change, a narrator in one-breath lines, and pictures that carry what the voice does not say.

## Commercial

Advertisements, launches and promos: a film that leaves one idea and asks for one action.

**The brief comes first**, in place of topic cards, at the top of `TREATMENT.md`. Ask for what is missing in the one
round of questions; whatever is still unknown, assume, and write the assumption down.

| Field | What it holds |
|---|---|
| Product | what is advertised, and the one thing it does better |
| Audience | who should act, and what they believe now |
| Proposition | the single idea the viewer keeps, in one sentence; two ideas are two commercials |
| Proof | why the viewer should believe it: a demonstration, a number, a person, a comparison |
| Tone | three words for it, and one it must never be |
| Mandatories | the logo, the product shot, a legal line, a price, the brand's colours and fonts |
| Action | what the viewer does next, and where |
| Lengths and places | the platforms, the formats and the lengths (6, 15, 30, 60 s) |

**Structures.** Problem, product, proof, action; a demonstration (watch it work); one idea carried by one picture
from the first frame to the last; a person who tells it in their own words; a tease whose reveal is the product.
Write three, as for any treatment, and choose one.

- **The hook comes in the first three seconds** (checked), and the product or the brand within the first five.
- **Muted, it still works**: the proposition, the proof and the action are on screen, and a vertical film burns its
  subtitles in (`subtitles.burnIn`).
- **One idea a shot.** Cutting may be faster (up to fifteen transitions a minute, quicker pans), and each cut still means
  something. A film cut to music anchors its shots to the beat grid (`scenedesk timeline <film> --bpm <n>`).
- **The hero shot holds**: the product at its best stays long enough to be looked at, not glimpsed.
- **The ending is the lockup**: the brand, its line and the action, held two seconds or more on a quiet frame, with
  the music's last note under it. Nothing new happens after it.
- **Plan the shorter versions in the beat sheet**: which beats make the 15-second and the 6-second cuts. A beat that
  is in no version goes now.
- **Claims.** Every claim has its proof in the treatment's facts and sources; a comparison is fair and current; a
  number gives its basis. In Chinese, avoid the absolute words China's Advertising Law forbids in advertising (such
  as `最佳`, `第一`, `国家级`, `最高级`).
- **Rights.** Logos, product pictures, music and people are cleared for advertising, and `labels.aiGenerated` says so
  when any picture is generated ([profiles.md](profiles.md#labels)).

## Cinema

Short fiction, mood pieces and visual essays: a film that makes the viewer feel before it makes them understand.

Styles that suit it: `ink-wash` for fables and legends, `cinematic-postcard` for photographs and footage, and the
drawn styles for a small story told in pictures (`scenedesk new … --genre cinema`).

**The premise comes first**: a person, what they want, what stands in the way, and what they choose. A mood piece
has a place, an hour, a feeling and one change in it. Write it in one sentence before anything else.

- **Beats are joined by "but" or "therefore"**, never by "and then": he waits for the last train, but she is not on
  it; therefore he walks the long way home. A run of "and then" is a list, not a story.
- **The monologue is a person thinking**, not a narrator explaining. It says less than it means, never describes the
  picture, and leaves room: a line, then a silence about as long (`pauseAfter`, or a longer `gaps.line`).
- **Show the turn.** The change happens in the picture, the light and the sound; the voice, if it speaks, comes
  after.
- **One voice.** A film has one speaking voice (film.json's `voice`): write a monologue, not dialogue, and let other
  people speak through what they do, or through words on screen.
- **The ending is an image**, and it may stay open: resolve the feeling, not every question. Hold it three seconds
  or more, and let the music end under it.
- **Homage, not copy.** A style that answers a film-maker's work borrows a grammar and what it means: step-printing
  for time slipping away, a foreground frame for watching someone who does not know, symmetry for an order that
  holds feeling back. It never rebuilds a film's scenes, characters, lines, posters or music.

## Documentary

Non-fiction about real people, places and events. A documentary is believed only as far as its sources are, so
honesty comes before every other rule here.

Styles that suit it: `archive` for documents, photographs and maps, `cinematic-postcard` for footage, and
`data-chronicle` for numbers over time (`scenedesk new … --genre documentary`).

**The subject and the sources come first**: the question the film pursues; the sources that can answer it
(documents, archives, interviews, footage, data); what may be used, and on what terms; and who is shown.

**Choose the mode** before the structure; each asks something different of the voice and the pictures.

| Mode | The voice | The pictures |
|---|---|---|
| expository | a narrator explains and argues | they prove what is said: documents, archive, maps |
| observational | little or none; people are heard as they are | footage that watches, held long |
| participatory | the maker asks; the answers lead | interviews, with the pictures they speak of |
| poetic | sparse, or none | images and sounds arranged by likeness and rhythm |
| essay | a first person builds an argument | evidence, in the order of the argument |

- **Real voices first.** A person's own words (an interview, a recording from the archive, a letter read whole) beat
  a narrator saying the same thing; narration bridges between them and never repeats them. Footage keeps its own
  sound (`scenedesk media sync`).
- **The hook is the strongest true thing**: a moment of footage, a document, a sentence someone said; never a
  reconstruction.
- **Every fact has its source** in the treatment; a quotation is word for word, with who said it and when; archive
  is credited on screen (a source line, `kit.text(id, 'Source: …', { role: 'label' })`, or the archive style's
  pinned `label` tag) and in the credits.
- **A reconstruction says so.** A generated or staged picture that could be taken for a photograph, footage or a
  document carries a visible label (`Reconstruction`, `Illustration`; in Chinese `情景再现`, `示意`) for as long as
  it is on screen, and never passes as archive. No real person's voice, or photographic likeness, is generated.
  Maps, charts and diagrams drawn in code are plainly drawings and need no label.
- **Fairness.** Nothing is cut so that it seems to mean what was not meant; a private person is recognisable only
  when that is fair to them; take care with victims, children and the bereaved.
- **The ending** says what was found and what is still open; it does not invent a closure the evidence does not
  give.

## Between genres

A film may lean on two genres: a brand's documentary, an explainer that ends on an action, a fable told as cinema.
Choose the genre whose ending the film has, set it in film.json, and take the other's rules where the treatment says
so and why.

## Visual craft and sound worlds

Never reduce a commercial, travel anthem, cinema piece or collage to four static 6-second vector rectangles. Match
the physical medium and the musical world (`scenedesk music compose <film> --world …`, defaulted in each style's
`style.json`):

- **Kinetic spots (`stomp`):** center-anchored `role: 'flash'` single words cut to every beat (0.3–0.5 s) with a
  deliberate silent pause (`pause` mark in `timeline.json`) before the final drop.
- **Anthems & visual promos (`cinematic`):** full-bleed photography or footage (`kit.plate` / `kit.clip`),
  intimate human detail before wide grandeur, split-screen or geometric match-cuts (`kit.splitMatch`), an accelerating
  montage and a brief silent breath before the lockup.
- **Dramatic & editorial pieces (`waltz-noir`, `chamber-whimsy`, `jazz-noir`, `groove`, `doc-pulse`):** pair genuine
  photographic, archival, or bespoke art plates with opposing cinematography and the matching sound world rather than
  static text slides.
