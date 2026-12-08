---
name: scenedesk
description: Make a short film in code from a topic to a finished MP4 with narration or beat grid, code art, photos or video clips, camera moves, transitions, grading, sound, music, subtitles and a cover; in 9 built-in styles across explainers (ink-wash, stick-figure, sketchnote, archive, coloured-pencil, cutaway) and commercials/benchmarks (kinetic-type, cinematic-postcard, evolution-arena), plus forked styles. Use for videos, explainers, ads, promos or side-by-side chronicles (视频、短片、科普、广告、宣传片、对比编年史).
---

# scenedesk

1. **Find the library.** Run `sh <folder of this SKILL.md>/bootstrap.sh` (or `node <folder>/bootstrap.mjs` on Windows;
   `bootstrap.sh update` updates the library and this entry). Its last line is `SCENEDESK=<path>`: keep that path.
   If it stops, tell the user what is missing; never install system software yourself.
2. **Set up if needed.** If the doctor reports scenedesk's own pieces missing, run
   `node "$SCENEDESK/cli/scenedesk.mjs" setup`, tell the user in one line what it will download, then `setup --yes`.
3. **Read `$SCENEDESK/AGENTS.md`** in full and follow it. In its commands, `scenedesk` means
   `node "$SCENEDESK/cli/scenedesk.mjs"`.
4. **Pictures & clips.** With no API key or `comfyui`, use your host's image tool (`art plan --provider agent`, make
   items with `referenceFiles`, then `art fulfill --via <host>`). Import clips via `media import`; curate visually and
   never repeat plates.
5. **Sound, music & QC.** Bundled CC0 concert samples (`library/audio/samples/`) and cinema FX (`pack:cine-*`) work
   offline. If `library audio-dir` is set, search it (`library search --kind sound|music`) for private `user:<rel>`
   tracks. Keep `kinetic-type`/`cinematic-postcard`/`evolution-arena` voiceless unless asked; check `contact` & `still`
   frames before `deliver`.

Make films in a folder the user chooses (default `films/<slug>`), never inside `$SCENEDESK`.
