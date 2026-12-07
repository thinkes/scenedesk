# Kinetic typography

High-impact Swiss typographic motion for commercial promos, product launches, and silent-readable social ads (`genre: "commercial"`).

## 1. Look

- Deep obsidian board (`#101216`) with a faint structural grid (`#242934`), stark ivory type (`#f7f7f5`), and one vivid accent (`#ff4d24` by default, freely overridden per brand via `kineticType({ palette: { accent } })`).
- Clean geometric hierarchy: one dominant headline, one crisp metric or proof point, generous negative space.
- Every key claim is large enough to understand on mute on a phone screen.

## 2. Motion grammar

- Decisive snaps and clean settles (`easeOut` / `easeInOut`): words slide out of masked baselines or scale cleanly into lock.
- Commercial pacing allows faster cuts and rhythmic beat transitions (`snap-wipe`, `band-split`, `zoom-through`, `match-cut`).
- Never strobe or flicker: contrast sweeps stay smooth and within WCAG 2.3.1 flash limits.

## 3. Helpers

- `kit.headline({ key, text, sub, x, y, size, align, color, accent, style, p })` — masked slide or scale kinetic headline.
- `kit.counter({ key, from, to, prefix, suffix, decimals, label, x, y, size, color, p })` — animated metric counter.
- `kit.card({ key, x, y, w, h, title, body, tag, fill, accent, p })` — sharp feature or pricing card with accent top rule.
- `kit.pill({ key, x, y, text, fill, color, p })` — rounded badge or CTA button.
- `kit.bar({ key, x, y, w, h, value, label, color, p })` — animated horizontal comparison bar.
- `kit.rule({ key, x, y, w, color, p })` — structural Swiss hairline rule.
- `kit.cta({ key, title, action, url, x, y, p })` — closing commercial lockup.

## 4. Sound and rhythm

- Tight percussive taps on headlines, counters, and bars; crisp air sweeps on `snap-wipe` and `zoom-through`; bright rhythmic score under narration or standalone beat cuts.

## 5. What to avoid

- Crowding more than three visual blocks onto one card.
- Putting dark accent text on the dark board (`contrast` enforces WCAG 4.5:1 for labels and 3:1 for titles).
