# Data chronicle

The invariants of the style. What a film may change is in `style.json`; how to draw it is in `engine/`. Made for
high-retention animated data stories — multi-decade GDP and market-cap bar chart races, rank-trajectory chronicles,
two-axis bubble evolutions and composition share flows (`genre: commercial`, voiceless-first, zero noise floor).

## 1. One unified visual language, four animated data modes

Choose the chart mode (or 3-act combination) that best exposes the story inside the dataset:

- **Horizontal bar chart race (`kit.barRace`):** Top-N rankings competing over time (provincial/national GDP, company
  market cap, EV deliveries, language popularity). Smooth log-linear interpolation, continuous fractional rank gliding,
  auto-scaling gridlines, category legend, giant bottom-right watermark year, live total counter, and milestone banner.
- **Rank-trajectory ribbons (`kit.bumpChart`):** Smooth cubic-Bezier ribbons sweeping left to right, revealing who
  climbed from mid-table to `#1` and who slid off the board. Ideal as an **Act III 6–8 s recap** right after a bar race.
- **2D quadrant bubble drift (`kit.bubbleDrift`):** Hans Rosling scatter evolution (two axes + bubble area + glowing
  trails) for two-variable correlations (GDP per capita vs life expectancy, sales vs margin).
- **Composition share stream (`kit.streamShare`):** 100% stacked flow over time for market share, energy mix or
  regional share shifts.

## 2. Three-act data cinema rhythm (from one sentence)

Never start cold on a static bar chart and never cut abruptly at the last year:

1. **Act I — 3–4 s Contrast Hook (`kit.dataHook`):** Open visibly on frame 0 with an immediate surprise or magnitude
   contrast (e.g. *"In 1978, China's #1 provincial economy was neither Guangdong nor Jiangsu"* + start/end multiplier
   cards). Stops a thumb before the race begins.
2. **Act II — Liquid-Silk Live Race (`kit.barRace` / `bubbleDrift` / `streamShare`, 20–36 s @ 60 fps):** Use
   `kit.series.pacedYear()` to cruise smoothly across steady periods while gently lingering through major historical
   turning points as milestone cards appear. Mirror milestone/lead-change timestamps as `{ "kind": "step" }` marks in
   `timeline.json` so `chrono-pulse` lands pure tonal chimes cleanly on the beat.
3. **Act III — Recap & Insight Hold (`kit.bumpChart`, 6–9 s):** Transition via `data-wipe` (`0.55 s` +
   `pack:cine-sub-whoosh`), sweep the full multi-decade rank ribbons across screen, and hold one crisp closing insight
   sentence + official source attribution.

## 3. Data-driven authoring & factual integrity

- **Separate data from rendering (`shots/series.js`):** Store `years`, `entities` (`id`, `name`, `color`, `values`),
  `legend`, `totals`, `milestones`, `unit`, and `source` cleanly in one data module so swapping topics requires zero
  engine changes.
- **Verified real data only:** Always verify key historical anchor years against authoritative public sources (National
  Bureau of Statistics, World Bank, IMF, Our World in Data, official filings) before writing `series.js`. Never invent
  fake numbers. Always show the unit and exact source line at the bottom of the frame.
- **Zero-noise studio audio:** Keep `"bed": null` (absolute `-180 dB` silence floor), pair with `chrono-pulse` music
  and pure tonal `pack:cine-sub-whoosh` / `pack:cine-step-chime`. Default voiceless; add narration only when requested.

## 4. Visual check before delivery

Extract `scenedesk still` frames for: (a) Act I contrast hook (`1.8 s`), (b) early race (`7 s`), (c) a mid-race
overtake + milestone card (`~18 s`), (d) final year before wipe, and (e) Act III `bumpChart` finale + `cover-16x9.png`.
Confirm zero overlapping labels, smooth readable units (`万亿` / `B` / `T`), legible text on mobile, and clean source credit.
