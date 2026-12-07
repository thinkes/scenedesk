# Editorial lookbook

Print magazine elegance in motion for product showcases, lifestyle brands, craft objects, and boutique hospitality (`genre: "commercial"`).

## 1. Look

- Warm cotton rag paper (`#f4f0e8`) graded with subtle 35mm film grain (`editorial-35mm` preset from `grade.js`).
- Asymmetric magazine grid: framed photo plates paired with quiet negative space, classic serif display titles (`EB Garamond` / `LXGW WenKai`), and crisp monospace specifications (`Courier Prime`).
- Restrained earth palette: deep espresso ink (`#1e1b18`), taupe rules (`#c5bba9`), terracotta accent (`#9e4422`).

## 2. Motion grammar

- Deliberate, poised pacing: plates unveil from clean editorial margins, slow Ken Burns drifts inside frames, `spread-wipe` and `film-dissolve` transitions between chapters.
- Let photography and craft details breathe; avoid loud commercial gimmicks.

## 3. Helpers

- `kit.masthead({ key, title, issue, season, p })` — refined magazine top bar with hairline rule.
- `kit.plate({ key, x, y, w, h, asset, caption, number, tint, pan, zoom, p })` — matted editorial photo/product plate with Ken Burns motion and figure caption.
- `kit.spec({ key, x, y, w, items, p })` — ruled monospace material/origin specification list.
- `kit.quote({ key, text, by, x, y, w, p })` — serif editorial pull-quote framed by thin hairlines.
- `kit.swatch({ key, x, y, colors, labels, p })` — tactile colourway/material strip.
- `kit.cta({ key, title, sub, url, x, y, p })` — understated brand lockup.

## 4. What to avoid

- Cluttering spreads with heavy borders or garish badges.
- Setting monospace labels smaller than readable phone scale.
