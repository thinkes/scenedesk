# Phase 3 Master Plan: Multi-Genre Agentic Film Studio

Approved roadmap extending `scenedesk` from a 6-style 2D explainer tool into a unified multi-genre studio supporting **explainers, commercial ads & promos (products, software, landscapes), auteur cinema (Wong Kar-wai, Wes Anderson, Film Noir), and documentaries**, while preserving every Phase 1–2 invariant:

- Every frame remains a pure, deterministic function of time (`window.film.render(t)`).
- Style grammars stay decoupled from media sources (code vectors, static art/photos, or deterministic video clips).
- Budgets, provenance, licences, and WCAG safety (`contrast`, `flashes`) are always enforced.
- Private profiles, custom styles, and promoted library assets stay in `~/.scenedesk/` outside git.

## Five-Layer Architecture (Genre × Style × Media)

1. **Genre & Directing Contract (`genre`)**: `explainer` | `commercial` | `cinema` | `documentary` — controls narrative structure templates, hook ceilings, transition density, pan speed limits, framing ratios, and genre-specific checks.
2. **Visual Styles (15 Styles across 3 Domains)**:
   - **Domain A — Explainers & Stories (shipped, 6)**: `ink-wash`, `stick-figure`, `sketchnote`, `archive`, `coloured-pencil`, `cutaway`.
   - **Domain B — Commercial & Promo (5 new)**:
     - `kinetic-type` (bold Swiss grid kinetic typography, beat-synced ad cuts, silent-readable)
     - `editorial-lookbook` (magazine spread layout, serif display + spec tags, 35mm grain, product stills/clips)
     - `cinematic-postcard` (2.39:1 letterbox, golden/blue-hour grading, Ken Burns or aerial clips, geo-coordinates, weather)
     - `product-demo` (SaaS UI frame/cursor/zoom + studio dark-rim hardware callouts)
     - `vox-collage` (cutout photography + torn paper + highlighter + animated data charts)
   - **Domain C — Cinema & Documentary (4 new)**:
     - `neon-hk` (Wong Kar-wai inspired neon cyan/crimson/amber grading, foreground occlusion frames, deterministic step-printing, date-stamp cards, intimate monologue)
     - `diorama` (Wes Anderson inspired centered symmetry, pastel palettes, flat lateral tracking, centered chapter cards)
     - `film-noir` (high-contrast chiaroscuro B&W or rain-slicked neo-noir, venetian blind shadows, low/Dutch framing)
     - `documentary` (4 sub-templates: Ken Burns archival, natural epic, investigative Vox, observational vérité; native sync audio, lower-thirds, citation badges)
3. **Hybrid Media Layer (`media/` + `kit.clip`)**: deterministic pre-decoded frame cache (`media/frames/<id>/`, gitignored) + optional extracted sync audio stem (`media/audio/<id>.wav`), supporting local `media import`, `media fulfill`, and `media sync`.
4. **Cinematic Post-Processing (`engine/runtime/grade.js`)**: deterministic colour grading matrices & split-toning, film grain, vignette/halation, deterministic step-printing frame blending, foreground occlusion masks (blinds, rain glass, doorframes), and widescreen letterboxing.
5. **Audio, Beat Timeline & Personal Studio Loop**: beat-grid anchors (`beat.01`, `drop.1`) for music-driven ads/promos, native `sync` audio stem in `mix`, Windows native compatibility + cross-OS CI, `scenedesk profile init`, `scenedesk style fork`, and incremental segment rendering.

## Phased Delivery

| Phase | Scope | Definition of Done |
|---|---|---|
| **3A** | Platform & foundation: Windows native fixes (6 POSIX assumptions), cross-OS GitHub Actions CI, `genre` contract + genre-aware checks, `scenedesk profile` CLI (`init`/`list`/`show`) | All unit/doc/repo tests pass; CI runs on Ubuntu, macOS, and Windows; `profile init` creates validated private profiles |
| **3B** | Cinematic post-processing (`engine/runtime/grade.js`) + first 3 new styles (`kinetic-type`, `editorial-lookbook`, `neon-hk`) + presets, tests, gallery scenes, and example films | All 3 new styles pass unit/gallery/prerender checks and deliver one-sentence example films |
| **3C** | Deterministic video clip layer (`media/` + `kit.clip` + `scenedesk media`), beat-grid timeline anchors, native `sync` audio stem in `mix` | Imported `.mp4` clips render deterministically across parallel workers with synced audio and −14 LUFS mastering |
| **3D** | Promo & documentary styles: `cinematic-postcard`, `product-demo`, `documentary` (4 sub-templates + lower-thirds), `vox-collage` + example films | All 4 styles work with both still images and video clips and pass all checks |
| **3E** | Remaining auteur styles (`diorama`, `film-noir`), `scenedesk style fork`, incremental segment rendering | All 15 styles shipped; single-shot re-renders accelerated by segment fingerprints; users can fork private styles |

## Status

Phases **3A–3E** are implemented and verified across `tests/phase3a.test.mjs` through `tests/phase3e.test.mjs`.
