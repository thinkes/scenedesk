# Checks

`scenedesk check <film>` runs every film check; `--only sound,contrast` runs some; `scenedesk check --repo` runs the
repository checks. Each writes `review/checks/<name>.json` and a line in `review/checks.md`, with a status:

| Status | Means |
|---|---|
| pass | measured and within the rule |
| warn | measured, and a person should look (it does not stop delivery) |
| fail | breaks the rule; `scenedesk deliver` stops until it is fixed |
| info | measured and reported, with no rule to pass (the hook, without a profile limit) |

Checks measure what can be measured. The last section lists what only a person can judge.

## The page

**render.** The film loads cleanly and becomes ready in time; it draws its first frame; the same time draws the same
pixels twice and in a second browser; it never touches the network; every font loads and holds every character
drawn; WebGL contexts are kept; nothing calls `Math.random` while rendering. *Fix:* the message names the cause.
Use `f.rand(...)` for randomness, load assets through the manifest, and give text a font that has its characters.

## Words

**hook.** When the line marked `hook` finishes. An explainer warns after 8 s; a commercial fails after 3.5 s and a
documentary after 6 s ([genres.md](genres.md#at-a-glance)); any limit set in the profile or film.json (`checks.hook.maxSeconds`)
fails when exceeded. *Fix:* shorten the lines before the hook, or move the hook earlier ([directing.md](directing.md#opening-hooks)).

**story.** The script's craft, as `scenedesk script <film> check` notes it before any voice is made: a hook that is
marked and comes in the first two lines; no opening greeting or "in this video"; no line longer than a breath (about
28 words or 42 Chinese characters); no narration of what the picture shows; nothing in brackets; no three numbers in
one breath; no run of lines joined by "and then"; no last line that sums up; and not three lines or more that put
their own words on screen (outside a commercial). A note is for the writer to weigh, so it warns. *Fix:* see
[directing.md](directing.md#the-narration-pre-check); a note the film means to keep stays as a warning.

**subtitles.** No overlapping or empty cues, no line over the format's limit, and, when subtitles are burned in,
the text on screen is the cue at each cue's middle. *Fix:* split long lines in the script, or adjust the profile's
subtitle settings.

**reading.** Every text on screen (subtitles aside) stays long enough to read: characters ÷ 6 + 0.5 s for Chinese
and Japanese, words ÷ 3 + 0.5 s for alphabetic text. A number counting in place (a counter, a clock) is one text, read
at the value it stops on. A profile may change it (`checks.reading`). *Fix:* hold the text longer, say less on
screen, or let the voice say it instead.

**layout.** At the moment each text is meant to be read (as for contrast below), it lies inside the frame (a text the
frame's edge cuts fails) and no other text sits on it (a warning). In 9:16 and 1:1, or when the film or profile sets
`safeAreas`, a text outside the safe area, under a feed's buttons and captions, warns too; in 16:9 the margin is the
style's to use. A counter is read at the value it stops on, and a text seen only while a transition passes is left to
the transition. *Fix:* lay text out from `kit.safe`, give it `maxWidth`, or move one of two texts that meet.

**contrast.** At the moment each text is meant to be read (the middle of its longest stretch written in full with no
transition passing over it), the frame is drawn with the text and without it; the text's own pixels must reach
4.5:1 against what is behind them, 3:1 for large text: titles, and any text half as large again as the subtitles
(WCAG 1.4.3). *Fix:* move the text onto quieter paper, darken the
ink, or ease off the light change behind it. A text that is whole only under a transition is measured there: give
it time on screen before the cut.

**speech.** Each line is cut from the master, transcribed offline and compared with the script; a difference is a
warning for a person to listen to: a misread name or number, a word the music covers. Numbers count the same written
in words, in Chinese numerals or in digits (a year said in pairs and a number read digit by digit too: "nineteen
fifty-six" is 1956, "four oh nine" 409; "97%" and "$5.83" are the words said; "September 7" and "the 7th of
September" are one date), and Chinese is compared by sound, so a homophone the recogniser chose
(another character with the same syllable) is not a difference; without pypinyin in the Python environment, Chinese
is compared by characters and the check says so (`scenedesk setup`). The last pass weighs each difference against
the audio: a word or two that the recogniser itself finds nearly as likely with the script's words put back (at most
e⁴, about 55 times, less: "fir" written "fur", "if I were starting" heard as "was starting") sounds as written. It is
listed in the summary, and in `out/LISTENING.md` for a person to hear once, instead of warned about; a word missing
or added, or a longer change, is always a warning, and a rare spelling of a name may still be one. The script is never
edited to match what was heard. *Fix:* add the name to the profile's lexicon, write the number as it should be said,
or lower the music there.

**credits.** No tool or vendor name appears on screen as if it were part of the film (subtitles aside; a film about a
tool, such as its commercial, names it in film.json's `checks.credits.allow`), and `out/CREDITS.md` names every
font, music file, image provider and model, found or imported picture, voice provider and model, and every sound that
is not CC0. *Fix:* take the name off screen; run `scenedesk deliver`, which writes the credits.

**cover.** In every format, each text on the cover lies inside the safe area, a centred text is centred within 1 %
of the width, and no two texts overlap. *Fix:* lay the cover out from `kit.size` and `kit.safe` (the frame and its safe area in the format being drawn),
not from fixed numbers.

## Pictures

**images.** The stored results of every picture in the art manifest: text found in a generated picture (words on
screen are drawn by code), a clean edge on cut-outs, colours near the palette. *Fix:* regenerate with the failure in
the prompt's avoid list, or replace the picture.

**reconstruction.** In a documentary or a film marked `"factual": true`, every generated or staged picture or video
clip must have a visible reconstruction label on screen for as long as it is shown. Generated means made by a picture
provider or the agent's image tool, or a clip made with `media fulfill`; a staged photograph you import is marked
with `art import --role staged`. *Fix:* keep a plain label ("Reconstruction", "Illustration"; `情景再现`, `示意`) on
screen over the whole span, or replace the picture with archival material.

**framing.** Between two shots of one scene joined by a hard cut, the subject changes size by at least the genre's ratio
(1.4× in an explainer, 1.25× in a commercial), or the cut reads as a jump. A match cut (`means: 'link'`) is exempt. With
no picture on screen to measure, the shots' declared sizes are compared, as a warning. *Fix:* change one shot's size, or
join them with a meaningful transition.

**eye-trace.** Warns when, across a hard cut that does not mean `contrast`, the main subject jumps more than 55% of
the frame diagonal. The subject is the largest picture, or else the largest word, that is seen: inside the frame and
not faded out. *Fix:* place the arriving subject near where the eye left the previous shot, or, when the jump
is the point, give the cut its meaning: `transition: { kind: 'cut', means: 'contrast', why }`.

**camera.** The subject plane pans at most the genre's share of the frame width a second (a seventh in an explainer,
0.45 in a commercial; at 24 fps), so the picture never judders; inside a key marked `follow`, a faster pan is a
warning. The result lists every move with its reason, for the animatic gate. *Fix:* give the move more time, a smaller
distance, or a `sine` ease.

**transitions.** At most the genre's number of non-cut transitions a minute (two in an explainer, fifteen in a commercial;
rounded up; a profile may change it), and none over the hook or a key phrase. *Fix:* cut the transition that means
least, or move it off the phrase.

**flashes.** Nothing flashes more than three times in any second, general or red (WCAG 2.3.1), looked at in nine
overlapping windows of the frame. *Fix:* fewer lightning flashes, slower flicker.

**black.** No span of 0.2 s or more is black. *Fix:* a shot is missing, or a fade lasts too long.

**stillness.** The picture never stands still (no pixel moving by more than 0.3 %) for longer than the genre allows:
6 s in an explainer, 3 in a commercial, 10 in cinema, 8 in a documentary (`checks.stillness.maxSeconds`). The hold
on the last image is exempt, and a freeze-frame keeps moving through what it annotates. A long hold under the voice
reads as a slide or a stalled render; it warns. *Fix:* a slow push, a reveal or a light change that says something,
or a cut on the line the shot carries.

**colour.** The finished film is tagged BT.709, limited range, 4:2:0, so players show it as rendered. *Fix:* render
and master with scenedesk; another encoder may drop the tags.

## Sound

**sound.** Each foley or transition sound peaks between its event and two frames after it, never before what is
seen. More than eight sound events in ten seconds is crowded (a warning), counted as an ear groups them: sounds
layered within 60 ms, or placed for one moment, are one event; a run of one sound, followed through the others, is
one when it is quick (each within 0.3 s of the last: a roll, a count that speeds up) or steady (a beat, a ticking
clock); the warning names the densest ten seconds and what fills them. Stings follow the style (ink wash: at most
two in a film, no comic sounds), and none lands on the hook or a key phrase; lightning with its thunder is one
sting. *Fix:*
fewer drawn events in a burst (a drawn person or icon should sound once, not once per stroke); take a sting off the
phrase or out of the film; a sound at 0 s has no room before it for its attack, so start the first drawing a few
tenths of a second in (`film.start+0.3`).

**loudness.** The master is within 1 LU of the target (−14 LUFS by default) and its true peak at or under −1 dBTP.
*Fix:* run `scenedesk master` again after any change to the mix.

## The repository

**size.** `AGENTS.md` at most 12 KB; each `docs/*.md` at most 15 KB; a style's `STYLE.md` at most 10 KB; a
technique's `NOTE.md` at most 3 KB. *Fix:* merge or delete text; never split a file to get round it.

**private.** No private term appears in a tracked file. The terms (channel names, voices, local paths, links,
email addresses), one per line, live in `<user data>/private-terms.txt`, which is never committed. *Fix:* take the
term out, or move that content into the private profile.

**library.** Every library item in reach validates, and every sound in a pack is CC0 or public domain, or CC BY with
its attribution. *Fix:* the message names the item and the field.

**licence.** Root `LICENSE` is MIT matching `package.json`, no third-party font binary or user film under `films/` is
tracked, and no audio file made by Apple macOS `say` is committed (Apple's macOS SLA forbids redistributing System
Voices). *Fix:* remove the offending file from git, and replace any `say` voice with recordings or a licensed voice.

## What only a person can judge

No check knows whether the film is good. At the gates, or when watching with `out/LISTENING.md`, a person judges:

- whether the hook makes them want the next sentence, and whether the ending lands;
- whether the story is true to its sources, and fair;
- whether anything in a factual film could be taken for a record it is not: a reconstruction without its label, a
  quotation out of its context;
- whether the pictures are beautiful, consistent with each other, and drawn the way the shot needs;
- whether each camera move, transition and light change means what the treatment says;
- whether the voice sounds natural, and names are said right (the speech check only points at candidates);
- whether the music suits the moment and steps aside for the voice;
- whether a sound is in sync to the eye and the ear, at the moments the checklist lists;
- how it plays on a phone, at a phone's volume, in a quiet room and a noisy one.

An agent never records these as judged. In one-sentence mode they are left for the person who watches the film
before publishing it.
