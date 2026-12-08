# Third-Party Notices

This repository contains original source code licensed under the **MIT License** (`LICENSE`), documentation and
example film sources licensed under **CC BY 4.0** (`LICENSE-DOCS`), code-synthesised sound effects and music
released under **CC0 1.0**, and a compact curated set of 17 concert-hall acoustic instrument samples
(`library/audio/samples/*.opus`, ~740 KB total) dedicated to the public domain under **CC0 1.0**:

## Bundled CC0 acoustic samples & cinema FX (`library/audio/samples/`, `library/sounds/scenedesk-cinema-v1/`)

- **Versilian Studios Chamber Orchestra 2: Community Edition (VSCO-2-CE)** — Sam Gossner / Versilian Studios,
  `CC0 1.0 Universal` (Public Domain Dedication), pinned at commit `440300901dfe9275fd84e0b7763af1f8443ae62e`
  (`https://github.com/sgossner/VSCO-2-CE`). Includes concert bass drum, concert snare, wooden claves, tambourine,
  concert gong, glockenspiel, cello section, violin section, concert harp and upright piano samples encoded to Opus
  (`~740 KB` total).
- **scenedesk-cinema-v1 (`library/sounds/scenedesk-cinema-v1/*.opus`, `~230 KB` total)** — 10 cinema sound-design
  effects (`cine-whoosh-fast`, `cine-whoosh-deep`, `cine-sub-drop`, `cine-riser-4s`, `cine-impact-hit`,
  `cine-gong-swell`, `cine-chime-shimmer`, `cine-wind-dawn`, `cine-sub-whoosh`, `cine-step-chime`) mastered by
  scenedesk contributors from VSCO-2-CE CC0 samples and deterministic DSP, dedicated under **CC0 1.0**.

Third-party software, fonts, and models are **not** bundled in this repository. They are either installed by the
user or downloaded at setup (`scenedesk setup --yes`) into gitignored local directories (`node_modules/`, `.venv/`,
`.browsers/`, `fonts/`, `models/`) under their own licences:

## Node.js dependencies (`package.json`)

- **playwright-core** — Apache License 2.0 (Microsoft). Downloads Chromium Headless Shell at setup (BSD-style / Chromium licences).

## Python dependencies (`requirements.in` / `requirements.lock`)

Installed into `.venv/` by `scenedesk setup`:

- **faster-whisper** — MIT License
- **rapidocr** — Apache License 2.0
- **onnxruntime** — MIT License
- **numpy** — BSD-3-Clause License
- **Pillow** — MIT-CMU License
- **fonttools** — MIT License
- **pypinyin** — MIT License

Transitive Python packages in `requirements.lock` use permissive / weak-copyleft open-source licences (MIT, BSD,
Apache-2.0, MPL-2.0, PSF-2.0, Zlib, CC0-1.0).

## Pinned models (`cli/setup/assets.json`)

Downloaded into `models/` by `scenedesk setup`:

- **RapidOCR / PaddleOCR (PP-OCRv6 det/rec, PP-OCRv4 cls)** — Apache License 2.0
- **Systran faster-whisper (small, medium)** — MIT License

## Fonts (`cli/setup/assets.json`)

Downloaded into `fonts/` by `scenedesk setup`:

- **EB Garamond** (Georg Duffner, Octavio Pardo) — SIL Open Font License 1.1 (`OFL-1.1`)
- **LXGW WenKai** (LXGW) — SIL Open Font License 1.1 (`OFL-1.1`)
- **Ma Shan Zheng** (Ma ShanZheng) — SIL Open Font License 1.1 (`OFL-1.1`)
- **Caveat** (Pablo Impallari, The Caveat Project Authors) — SIL Open Font License 1.1 (`OFL-1.1`)
- **Courier Prime** (Alan Dague-Greene, The Courier Prime Project Authors) — SIL Open Font License 1.1 (`OFL-1.1`)
- **Barlow Semi Condensed** (Jeremy Tribby, The Barlow Project Authors) — SIL Open Font License 1.1 (`OFL-1.1`)
- **Patrick Hand** (Patrick Wagesreiter) — SIL Open Font License 1.1 (`OFL-1.1`)

Per-film font subsets generated under `<film>/fonts/` are local render artifacts and are excluded from version
control and delivery packages (`out/`). If you ever redistribute a standalone font file or subset, include the
corresponding `OFL.txt` licence and copyright notice and comply with SIL OFL 1.1 Reserved Font Name terms.

## External system tools and voices

- **FFmpeg / ffprobe (with `libx264`)** — Not bundled. Installed separately by the user and invoked as an external
  CLI subprocess. FFmpeg/x264 builds with `libx264` are typically licensed under GPLv2+; invoking the user's system
  binary as a subprocess does not change the MIT licence of this codebase.
- **Apple macOS System Voices (`say`)** — Not bundled and never committed to this repository. Under the Apple macOS
  Software License Agreement, macOS System Voices are restricted to **personal, non-commercial use** and must not be
  publicly shared, published, or redistributed. Use them only for local drafts; replace them with your own recordings
  or a commercially/publicly licensed voice before publishing or sharing a film.
- **Museum Open Access APIs** (`images/find.mjs`) — Queries The Cleveland Museum of Art, The Art Institute of
  Chicago, and The Metropolitan Museum of Art strictly for CC0 / public-domain works, and records provenance and
  credits in `out/CREDITS.md`.
