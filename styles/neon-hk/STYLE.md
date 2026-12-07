# Neon Hong Kong cinema

Poetic nocturnal cinema inspired by Wong Kar-wai and Christopher Doyle (`genre: "cinema"`): jade shadows, crimson and sodium-amber neon glow, foreground obstructions, deterministic step-printing echoes, and exact date-stamped inner monologues.

## 1. Look

- Deep midnight jade backdrop (`#091416`) graded with `neon-hk` split-toning (cool jade shadows, warm crimson-amber highlights), 35mm film grain, vignette, and optional 2.39:1 widescreen letterbox (`letterbox: true` by default in 16:9).
- Warm ivory typography (`#f3ebd8`) on dark shadows so every date card, neon sign, and monologue reads cleanly above WCAG contrast thresholds.
- Voyeuristic framing: use foreground pillars (`doorframe`), venetian blinds (`blinds`), or wet window panes (`rain-glass`) to create intimacy and longing.

## 2. Motion grammar

- **Deterministic step-printing**: quantize motion to 8–10 fps (`stepTime(t, 8)`) and layer decaying ghost echoes so slow motion smears like optically step-printed 35mm film while staying 100% reproducible.
- `step-dissolve` (smeared optical crossfade) and `fade-black` (chapter pause) separate memories; hard cuts keep scenes intimate.
- Never strobe neon signs: glow breathes gently well below WCAG 2.3.1 flash limits.

## 3. Helpers

- `kit.bokeh({ key, count, t, z, colors, stepFps })` — drifting wet-street neon light orbs with optical echoes.
- `kit.neonSign({ key, x, y, text, color, vertical, t, z, p })` — nocturnal neon signboard with soft atmospheric halo.
- `kit.silhouette({ key, kind, x, y, h, t, z, stepFps, p })` — code-drawn nocturnal scenes (`person`, `alley`, `window`, `table`) with wet-pavement reflection and step-print echoes.
- `kit.sceneCard({ key, x, y, w, h, asset, stepPrint, t, z, p })` — photograph or AI still frame rendered with step-print echo.
- `kit.timestamp({ key, date, time, place, x, y, p })` — iconic Hong Kong cinema date/time stamp.
- `kit.monologue({ key, text, x, y, align, p })` — warm ivory inner monologue card.
- `kit.occlusion({ kind, side, alpha, t })` — foreground `doorframe`, `blinds`, or `rain-glass` layer.

## 4. What to avoid

- Bright flat daylight washes or frantic commercial graphics.
- High-frequency flickering lights (keep glow breath subtle and slow).
