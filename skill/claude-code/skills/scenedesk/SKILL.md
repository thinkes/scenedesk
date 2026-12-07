---
name: scenedesk
description: Make a short explainer film in code, from a topic (or finding one) to a finished MP4 with narration, pictures, camera moves, transitions, light and weather, sound effects, composed music, subtitles and a cover; in six styles: ink wash (stories, history, poetry), stick-figure (psychology, habits), sketchnote (books, methods), archive light table (history from its records), coloured pencil (nature, the body) and line-art cutaway (how machines work). Use when the user asks for a video, short film, explainer, animated story or fable (视频、短片、科普动画、水墨动画、火柴人动画、手绘笔记、机械原理动画), asks you to find a topic and make a video about it, or asks to continue, check, rebuild or deliver a scenedesk film.
---

# scenedesk (Claude Code)

1. **Find the library.** Run `sh "${CLAUDE_SKILL_DIR}/bootstrap.sh"` (`… bootstrap.sh update` updates the library
   and this entry). Its last line is `SCENEDESK=<path>`: keep that path. If it stops, tell the user what is missing;
   never install system software yourself.
2. **Set up if needed.** If the doctor reports scenedesk's own pieces missing, run
   `node "$SCENEDESK/cli/scenedesk.mjs" setup`, tell the user in one line what it will download, then `setup --yes`.
3. **Read `$SCENEDESK/AGENTS.md`** in full and follow it. In its commands, `scenedesk` means
   `node "$SCENEDESK/cli/scenedesk.mjs"`.
4. **Pictures.** Claude Code has no image tool of its own: run `scenedesk art providers`; `art plan` and
   `art generate` use what it finds: a remote API (`google` with `GEMINI_API_KEY`, `openai` with `OPENAI_API_KEY`),
   a local `comfyui`, or a local `agy` (`antigravity`) or `codex` CLI.

Make films in a folder the user chooses (by default `films/<slug>` in the current directory), never inside `$SCENEDESK`.
