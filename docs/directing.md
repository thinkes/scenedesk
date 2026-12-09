# Directing

How to make a short film that people watch to the end and remember. This page holds in every genre and is told
first for the explainer; what changes in a commercial, a piece of cinema or a documentary is in
[genres.md](genres.md). The workflow and its commands are in [AGENTS.md](../AGENTS.md); the grammar of shots, cuts,
sound and light is in [film-language.md](film-language.md). Rules here are checked by a question in the treatment
unless they say otherwise.

## The order of decisions

Decide in this order, and do not polish what a later decision may cut:

1. **Emotion**: what should the viewer feel, and when?
2. **Story**: what do they understand by the end that they did not at the start?
3. **Rhythm**: where does the film breathe, and where does it press on?
4. **The eye**: across each cut, is what matters where the eye already is?
5. **The screen**: does each subject keep its side of the frame, and each movement its direction?
6. **The space**: does the viewer always know where things stand in relation to each other?
7. Then the picture, the sound and their polish.

The first six are Walter Murch's order for choosing a cut; when two of them pull apart, the one higher in the list
wins. A beautiful shot that breaks the rhythm goes.

## Topic cards

Use them when the user asks for a film without a topic, or asks you to find one. A commercial starts from a brief
instead, cinema from a premise and a documentary from its subject and sources ([genres.md](genres.md)). Search the
web with your own search tools; scenedesk calls no topic service. Read the sources you cite; never invent a fact or
a quotation.

1. **Fit the style.** Each style lists the topics it serves (`topics` in its `style.json`; ink wash: Eastern
   stories, fables, people of the past, poetry, philosophy, history before photographs).
2. **Gather candidates.** Search for stories, questions and anniversaries in those areas: what people are asking
   about now, what is newly found or newly argued over, what an old story says about a present worry. Prefer topics
   with a turn (a surprise, a reversal, a cost) over topics that are only a list of facts.
3. **Write a card for each of three candidates:**

   | Field | What it holds |
   |---|---|
   | Title | a working title, in the film's language |
   | The question | the one question the film answers, as a viewer would ask it |
   | The turn | the surprise or reversal that makes it worth a minute |
   | Why now | what makes it timely, or timeless, for this audience |
   | Hook | the first sentence of narration (see Opening hooks) |
   | Pictures | what the style can draw for it in code, what a museum may have, what must be generated |
   | Facts | three to five facts the film needs, each with its source |
   | Risks | disputed facts, sensitive subjects, rights in the pictures |

4. **Recommend one** and say why. In one-sentence mode, take your recommendation and go on; write the three cards
   at the top of `TREATMENT.md` so a person can see what was weighed.

## The question chain

A good explainer is a chain of questions, each answer raising the next. Write the script's beats as questions
before writing any narration:

- Beat 1 asks the film's question (the hook).
- Each later beat answers the question before it and leaves a new one open: "So the horse came back, with a mare.
  Lucky? The neighbours thought so. But then…"
- The last beat answers the film's question, and shows what changed (see The ending shows a change).

If a beat answers nothing or asks nothing, cut it or merge it. If two beats in a row answer without asking, the
viewer has no reason to stay: turn the second into a question. In a story the same rule reads: each beat is joined
to the next by *but* or *therefore*, never by *and then*.

## Opening hooks

The first five seconds decide whether the film is watched; on a phone, the first two. The hook is the line marked
`hook` in the script; `scenedesk timeline` reports when it ends, and the genre or the profile may set a limit
(`checks.hook.maxSeconds`; a commercial's is 3.5 s).

- **The first frame hooks before any word.** It is often the cover, and on a phone it decides the swipe: make it a
  picture worth stopping for, already about the question.
- **Open on the question or the turn, not on the topic.** "An old man lost his only horse. His neighbours came to
  say sorry. He said: maybe it's good luck." beats "Today we look at an old Chinese fable."
- **One concrete image** in the first sentence, which the first shot draws.
- **Commit to one real subject — never empty wallpaper.** Especially in voiceless spots or when the brief is broad,
  choose a specific, tangible subject with a clear progression (a craft from raw material to finished work, a place
  across its facets, a real transformation) rather than asking the user to pick from vague options or stitching
  unrelated pretty shots under a hollow slogan.
- **No greeting, no channel name, no "in this video".** The title card, if the profile has one, says who made it.
- **Make a promise the film keeps.** The hook's question is answered by the end, or the film owns that it is not.

## The narration pre-check

Before any voice is made (gate 1, or before `voice plan` in one-sentence mode), run `scenedesk script <film> check`:
it notes what can be counted (a hook missing or late, a greeting, a line past a breath, narration of the picture,
brackets, a run of numbers, "and then" chains, a summing-up ending). Then read the script aloud in your head and
check:

- each line is one breath (about 10–20 words, or 12–30 Chinese characters) and says one thing;
- it is written for the ear: the subject first, plain words, nothing in brackets, no two numbers in one breath;
- numbers, names and dates are written the way they should be said (and the profile's lexicon covers names the
  voice gets wrong);
- no line depends on a picture the viewer has not seen yet, and none says what the picture already shows (see
  Voice and picture);
- the key phrases are marked (`key`), so no transition or sting lands on them;
- the language is the audience's, not the source's: a Chinese film for a Chinese audience is written in Chinese,
  not translated line by line;
- the lines fit the time budget, with its silences;
- each fact has its source in the treatment.

## Voice and picture

The voice says what the picture cannot; the picture shows what the voice need not say. A film whose voice describes
its pictures is a radio play with illustrations.

- Never narrate what is on screen ("here we see a horse"): say what it means, what it costs, what comes next.
- Words on screen (`screen` in the script) add what the voice does not say: a date, a name, a number, a verdict.
- Give a beat or two to the picture alone: the turn, the arrival, the aftermath (the `pillow-shot` recipe is one
  way).
- The picture may arrive first: show the horse coming home, and only then say "months later".
- The last line does not summarise. It answers the hook, or it leaves an image the viewer keeps.

## The time budget

Count before writing. A minute of unhurried narration holds about 230–260 Chinese characters or 140–160 English
words; a brisk explainer runs faster, a story slower. Then leave room: about a sixth of the film has no voice (the
first image, the silences after weighty lines, the pillow shots, the last hold). So a 60-second explainer holds
roughly 190–220 characters or 120–135 words. `scenedesk timeline <film> --estimate` times the script before any voice
is made; compare it with the seconds in the beat sheet, and cut words rather than squeeze the silences.

Silences are written too: `pauseAfter` on a line, and `gaps` in film.json or the profile for the whole film. Each
genre's usual shot lengths and pauses are in [genres.md](genres.md#at-a-glance).

## The treatment

`TREATMENT.md` comes before the script. Its headings, in order:

- **topic cards or brief**: the three cards that were weighed (a commercial's brief, a fiction's premise, a
  documentary's subject and sources: see [genres.md](genres.md));
- **logline**: the film in one sentence: who or what, the question or the want, and the turn;
- **audience**: who they are, what they should understand and what they should feel;
- **three candidate structures**: the first idea is usually the style's cliché, so write three, choose one and say
  why (for example: the story told straight; the story told backwards from its ending; the story as three
  verdicts);
- **beat sheet and time budget**: each beat with the question it asks or answers (or its *but* or *therefore*),
  what the viewer feels, and its seconds; the total, and the share without voice;
- **first image, last image**: what the viewer sees before any word, and what they see last; the two often answer
  each other;
- **voice**: who speaks and how: the pace, the warmth, where it slows, which lines carry the weight (the voice and
  its settings go in film.json);
- **references**: two or three works worth learning from, and for each what to learn and what not to take;
- **style and techniques**: which techniques, where, and what each makes clear;
- **film language**: the camera route, each shot's size and angle, each transition and its meaning, the beds, the
  light changes, the weather, any slow motion, time-lapse or freeze, naming the library presets and recipes used
  (a table of shots works well);
- **the music plan**: where music plays, why, and what it means to this audience;
- **facts and sources**: each fact the film states, with its source;
- **the risks**, and **how this film differs from the style's example**.

## The ending shows a change

The end of the film shows the subject doing something new and getting a new result: the old man's son is spared
the war because of the broken leg. It is not a list of lessons. If the last minute is a numbered list of tips, the
film has stopped being a story; find the scene that shows the lesson.

- The last image often answers the first: the same place, now understood differently (the `return` camera move).
- Hold the last image after the last word, and let the music end there rather than stop.

## When the style fights the format

Ink wash wants empty paper and stillness; a dense explainer wants words all the way through. The treatment decides
where each wins. A usual answer: two or three passages with no narration at all (an empty landscape, a slow
stroke), placed after the weightiest lines (the pillow-shot recipe).

## Music

Music is spotted at the animatic, never added at the end: decide where it plays, why, and what it means to this
audience, and write it in `music/cues.json` with its `why` and `meaning`. `scenedesk music compose` writes an original
score to the timeline in a mood (calm, wonder, sorrow, tension, bright, epic); a licensed recording can replace it
(`scenedesk music add`). The music always steps aside for the voice: it ducks under every line, by the genre's depth
(12 dB in an explainer or a documentary, 10 in cinema, 9 in a commercial; `duck` on a cue changes it).

- **It turns with the story**, not only at chapters: the composed score moves to a new section where a chapter
  begins, so let a turn begin a chapter.
- **A breath of silence before a turn** lets the turn land; the music comes back after it.
- **It ends on a note that resolves**, under the last image, not on a fade that runs out.

## Questions, not quotas

Never aim for "at least four camera moves" or "a transition every chapter". Ask instead:

- what does this camera move tell the viewer?
- what does this transition mean: time, place, chapter, scale, link or contrast? If none, cut.
- what does the viewer feel at this point, and does the sound agree?
- what would be lost if this shot were cut?

## Comparing with the example

Read a style's example films only after the treatment is written, then compare yours with the example on six
points: the structure, the opening, the signature shot, the camera route, the music and the ending. Where they are
the same, change yours or say in the treatment why it must be the same. A style with no example film yet has nothing
to compare with: say so in the treatment, and compare with the films made in it before, when the user shares them.

## Looking at your own work

Before rendering, look at frames: `scenedesk still <film> --at 1.5,8,14.2` writes PNGs to `review/stills/`. Check that
each frame reads at a glance, the subject is where the eye goes, the empty space the style asks for is there (a
third of the frame in ink wash), the words are readable, and nothing looks broken. Fix, then look again.
`scenedesk check <film>` measures what can be measured ([checks.md](checks.md)); what only a person can judge is
listed there too.

Then read the storyboard: `scenedesk storyboard <film> --stills` writes the shot list with a frame of every shot, its
narration, camera, light, transition and sound; `--contact 2` adds a contact sheet, a frame every two seconds and
on both sides of every cut, for the rhythm and the eye trace at a glance. Ask of each shot what the viewer would lose without it, whether its
length (the summary gives the average) fits the line it carries, and whether two long shots in a row need a cut
between them to breathe.

Then write director's notes in `review/director-notes.md`, as after a screening, going through the film beat by
beat:

- Does the first frame stop a thumb, and does the hook end in time?
- Does each beat ask, answer or turn, and does any line say what is already on screen?
- Where the story turns, do the light, the sound or the music turn with it?
- Do the shot lengths vary, and does any shot outstay its line?
- Across each hard cut, is the subject where the eye already was? Look at the frames either side of the cut
  (`scenedesk still <film> --at 12.45,12.55` for a cut at 12.5 s).
- Does the last image hold, and does the music end rather than stop?

Fix what the notes find, then look again. The notes are the agent's own reading, not a person's: they never stand in
for a gate, and `out/LISTENING.md` still lists what a person must hear.
