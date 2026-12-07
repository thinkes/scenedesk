# Documentary

Broadcast-grade non-fiction documentary style (`genre: "documentary"`) covering four established modes: **Ken Burns archival**, **natural epic**, **investigative essay**, and **observational vérité**.

## 1. Look

- Naturalistic low-saturation bleach-bypass grade with subtle 16mm/35mm grain via `grade.js`.
- Clean journalistic typography: serif chapter slates (`EB Garamond` / `LXGW WenKai`), condensed lower-third interviewee cards (`Barlow Semi Condensed`), and crisp source citations.

## 2. Helpers

- `kit.footage({ key, clip, asset, t, zoom, pan, p })` — full-bleed documentary video clip (`kit.clip`) or archival photograph with slow Ken Burns motion (falls back to a calm studio slate frame if no media is attached).
- `kit.lowerThird({ key, name, role, org, x, y, p })` — broadcast interviewee identifier bar with amber accent rule.
- `kit.citation({ key, source, year, x, y, p })` — unobtrusive top-right archival or location credit badge.
- `kit.slate({ key, number, title, year, p })` — solemn full-frame chapter slate card.
- `kit.excerpt({ key, text, source, x, y, w, p })` — cited primary-source quote block.

## 3. Native sync audio

- Schedule interview or field ambience clips via `scenedesk media sync <film> <clip> --at <anchor>`; `scenedesk mix` automatically ducks the music score beneath sync audio.
