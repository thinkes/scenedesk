# Cinematic postcard

Widescreen travel, destination, and landscape promo style (`genre: "commercial"`): golden-hour or blue-hour colour grading, 2.39:1 letterbox, Ken Burns photography or aerial video clips (`kit.clip`), and restrained geographic typography.

## 1. Look

- Full-bleed twilight/golden-hour landscape canvas graded via `grade.js` (`golden-hour` or `blue-hour`, subtle 35mm film grain, gentle vignette, 2.39:1 cinema scope bars in 16:9).
- Crisp warm ivory display titles (`EB Garamond` / `LXGW WenKai`) paired with understated monospace coordinates (`Courier Prime`).

## 2. Helpers

- `kit.backdrop({ key, clip, asset, t, mood, zoom, pan, p })` — full-bleed aerial video clip (`kit.clip`) or photograph with smooth Ken Burns motion, or a layered code-drawn twilight mountain horizon when no footage is supplied.
- `kit.location({ key, place, coords, elevation, x, y, align, p })` — clean travel destination badge with GPS coordinates.
- `kit.chapterTitle({ key, title, sub, x, y, p })` — poetic wide-set widescreen display title.
- `kit.stamp({ key, label, value, x, y, p })` — understated altitude / distance / time travel stamp.

## 3. What to avoid

- Heavy opaque UI boxes covering the landscape.
- Fast jarring cuts; let vistas hold and breathe on music beats.
