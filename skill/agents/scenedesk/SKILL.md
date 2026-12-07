---
name: scenedesk
description: Make a short film in code from a topic to a finished MP4 with narration or beat grid, code art, photos or video clips, camera moves, transitions, grading, sound, music, subtitles and a cover; in 15 styles across explainers (ink-wash, stick-figure, sketchnote, archive, coloured-pencil, cutaway), commercials/promos (kinetic-type, editorial-lookbook, cinematic-postcard, product-demo, vox-collage), and cinema/documentary (neon-hk, diorama, film-noir, documentary). Use when the user asks for a video, short film, explainer, ad, promo, demo, or cinema/doc piece (视频、短片、科普动画、广告、宣传片、产品演示、王家卫风、纪录片、水墨动画), or to check, rebuild or deliver a scenedesk film.
---

# scenedesk

1. **Find the library.** Run `sh <folder of this SKILL.md>/bootstrap.sh` (or `node <folder>/bootstrap.mjs` on Windows;
   `bootstrap.sh update` updates the library and this entry). Its last line is `SCENEDESK=<path>`: keep that path.
   If it stops, tell the user what is missing; never install system software yourself.
2. **Set up if needed.** If the doctor reports scenedesk's own pieces missing, run
   `node "$SCENEDESK/cli/scenedesk.mjs" setup`, tell the user in one line what it will download, then `setup --yes`.
3. **Read `$SCENEDESK/AGENTS.md`** in full and follow it. In its commands, `scenedesk` means
   `node "$SCENEDESK/cli/scenedesk.mjs"`.
4. **Pictures & clips.** With no `GEMINI_API_KEY`, `OPENAI_API_KEY` or `comfyui`, use your host's image tool:
   `scenedesk art plan <film> --provider agent`, make each item in `art/plan.json` (with `referenceFiles`), then
   `scenedesk art fulfill <film> <item> <file> --via <host>` (`antigravity` or `gpt-imagegen`). Import video clips
   with `scenedesk media import`.

Make films in a folder the user chooses (by default `films/<slug>` in the current directory), never inside `$SCENEDESK`.
