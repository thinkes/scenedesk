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

**hook.** When the line marked `hook` finishes. Reported only, unless the profile sets `checks.hook.maxSeconds`.
*Fix:* shorten the lines before the hook, or move the hook earlier ([directing.md](directing.md#opening-hooks)).

**subtitles.** No overlapping or empty cues, no line over the format's limit, and, when subtitles are burned in,
the text on screen is the cue at each cue's middle. *Fix:* split long lines in the script, or adjust the profile's
subtitle settings.

**reading.** Every text on screen (subtitles aside) stays long enough to read: characters ÷ 6 + 0.5 s for Chinese
and Japanese, words ÷ 3 + 0.5 s for alphabetic text. A profile may change it (`checks.reading`). *Fix:* hold the
text longer, say less on screen, or let the voice say it instead.

**contrast.** At the moment each text is meant to be read (the middle of its longest stretch written in full with no
transition passing over it), the frame is drawn with the text and without it; the text's own pixels must reach
4.5:1 against what is behind them, 3:1 for titles (WCAG 1.4.3). *Fix:* move the text onto quieter paper, darken the
ink, or ease off the light change behind it. A text that is whole only under a transition is measured there: give
it time on screen before the cut.

**speech.** Each line is cut from the master, transcribed offline and compared with the script; a difference is a
warning for a person to listen to: a misread name or number, a word the music covers. Numbers count the same written
in words, in Chinese numerals or in digits, and Chinese is compared by sound, so a homophone the recogniser chose
(another character with the same syllable) is not a difference; without pypinyin in the Python environment, Chinese
is compared by characters and the check says so (`scenedesk setup`). The script is never edited to match what was heard. *Fix:* add the name to the profile's
lexicon, write the number as it should be said, or lower the music there.

**credits.** No tool or vendor name appears on screen as if it were part of the film (subtitles aside), and
`out/CREDITS.md` names every font, music file, image provider and model, found or imported picture, voice provider
and model, and every sound that is not CC0. *Fix:* take the name off screen; run `scenedesk deliver`, which writes the
credits.

**cover.** In every format, each text on the cover lies inside the safe area, a centred text is centred within 1 %
of the width, and no two texts overlap. *Fix:* lay the cover out from `kit.size` and `kit.safe` (the frame and its safe area in the format being drawn),
not from fixed numbers.

## Pictures

**images.** The stored results of every picture in the art manifest: text found in a generated picture (words on
screen are drawn by code), a clean edge on cut-outs, colours near the palette. *Fix:* regenerate with the failure in
the prompt's avoid list, or replace the picture.

**framing.** Between two shots of one scene joined by a hard cut, the subject changes size by at least 1.4×, or the
cut reads as a jump. A match cut (`means: 'link'`) is exempt. With no picture on screen to measure, the shots'
declared sizes are compared, as a warning. *Fix:* change one shot's size, or join them with a meaningful
transition.

**camera.** The subject plane pans at most a seventh of the frame width a second (at 24 fps), so the picture never
judders; inside a key marked `follow`, a faster pan is a warning. The result lists every move with its reason, for
the animatic gate. *Fix:* give the move more time, a smaller distance, or a `sine` ease.

**transitions.** At most two non-cut transitions a minute (rounded up; a profile may change it), and none over the
hook or a key phrase. *Fix:* cut the transition that means least, or move it off the phrase.

**flashes.** Nothing flashes more than three times in any second, general or red (WCAG 2.3.1), looked at in nine
overlapping windows of the frame. *Fix:* fewer lightning flashes, slower flicker.

**black.** No span of 0.2 s or more is black. *Fix:* a shot is missing, or a fade lasts too long.

**colour.** The finished film is tagged BT.709, limited range, 4:2:0, so players show it as rendered. *Fix:* render
and master with scenedesk; another encoder may drop the tags.

## Sound

**sound.** Each foley or transition sound peaks between its event and two frames after it, never before what is
seen. More than eight in ten seconds is crowded (a warning). Stings follow the style (ink wash: at most two in a
film, no comic sounds), and none lands on the hook or a key phrase; lightning with its thunder is one sting. *Fix:*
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
- whether the pictures are beautiful, consistent with each other, and drawn the way the shot needs;
- whether each camera move, transition and light change means what the treatment says;
- whether the voice sounds natural, and names are said right (the speech check only points at candidates);
- whether the music suits the moment and steps aside for the voice;
- whether a sound is in sync to the eye and the ear, at the moments the checklist lists;
- how it plays on a phone, at a phone's volume, in a quiet room and a noisy one.

An agent never records these as judged. In one-sentence mode they are left for the person who watches the film
before publishing it.
