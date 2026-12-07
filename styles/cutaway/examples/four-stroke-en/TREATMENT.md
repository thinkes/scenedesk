# Treatment — How One Spark Becomes Motion

## Topic cards

| Field | Card 1 (recommended) | Card 2 | Card 3 |
|---|---|---|---|
| Title | How One Spark Becomes Motion | How a Mechanical Escapement Keeps Time | How a Centrifugal Pump Lifts Water |
| The question | If only one of an engine's four strokes makes power, how does the machine keep turning? | Why does a coiled spring unwind in steady ticks instead of all at once? | How does a spinning wheel turn motion into water pressure? |
| The turn | Three strokes consume energy; a heavy flywheel and a 2:1 timing gear train turn one brief burst into steady rotation. | The anchor rock locks and releases one tooth at a time. | Impeller blades sling water outward, creating suction at the eye. |
| Why now | Iconic cutaway subject showcasing cut-open cylinders, moving pistons, valves with coil springs, hot/cold/current flows, meshing 2:1 gears and an exploded assembly. | Great gear/spring subject. | Classic fluid cutaway. |
| Hook | Inside a four stroke engine, the piston makes four trips up and down, yet only one of them makes power. | Wind a watch spring and it wants to unwind in half a second, yet it runs for forty hours. | A water pump has no bucket and no scoop, yet it lifts water ten stories high. |
| Pictures | 100% code-drawn cutaway solids: hollow cut-open cylinder, brass piston, valves and springs, cold/hot/current flows, 2:1 meshing gears, exploded assembly, callouts, dimensions, title block. | Code-drawn gears and anchor. | Code-drawn impeller and volute casing. |
| Facts | Nikolaus Otto's 1876 four-stroke internal combustion cycle (Intake -> Compression -> Power -> Exhaust); one cycle takes 4 strokes = 720° (two full crankshaft revolutions); camshaft turns at half crankshaft speed via a 2:1 gear ratio; typical spark-ignition compression ratios around 10:1; only 1 of 4 strokes produces power while the flywheel carries the other 3. | Verge/anchor escapement (17th c.). | Centrifugal pump Euler equation. |
| Risks | Keep every on-screen dimension accurate (`10 : 1` typical ratio, `2 : 1` gear ratio, `720°` cycle) — never invent fake millimetre measurements. | Escapement geometry is delicate. | Simpler flow story. |

**Choice:** Card 1. It uses every single cutaway helper (`machine` with `cut`, `explode`, `ghost`, `gear`, `cylinder`, `box`, `cone`, plus `flow` in cold/hot/current, `spring`, `callout`, `dimension`, `detail`, `titleBlock`) around a genuine puzzle.

## Audience

Curious general viewers who drive or ride past engines every day and want a crisp visual explanation of what actually happens inside.

- **Feel:** Immediate puzzle ("only one in four?"), mechanical clarity as each stroke and gear meshes cleanly, satisfaction when the exploded parts close back into steady motion.
- **Understand:** The four-stroke cycle converts one brief combustion stroke per 720° into smooth rotation by coordinating intake/exhaust valves at half speed (2:1 gears) and storing momentum in a flywheel.

## Three candidate structures

1. **Parts catalogue first:** Name every bolt and shaft before explaining motion. *Rejected:* boring, breaks "every part drawn is a part explained".
2. **History of internal combustion:** Lenoir -> Otto -> Diesel -> modern EVs. *Rejected:* belongs in archive style, dilutes the mechanical principle.
3. **Puzzle -> Cut open through the 4 strokes -> 2:1 Timing Detail -> Exploded view & 1-in-4 flywheel -> Reassemble (chosen):** Opens on the 1-in-4 puzzle, cuts the cylinder open to trace cold intake, compression, spark/hot power and exhaust, enlarges the 2:1 timing gears via `detail-view`, pulls the 5 groups apart, shows the 1-in-4 proportion, and puts the machine back together.

## References

- **David Macaulay, *The Way Things Work*:** Learn turning machines to three-quarter views, stripping away one wall, and tracing one clean flow at a time. Never clutter with unlabelled bolts.
- **Animagraffs technical cutaways:** Learn separating cutaway shots from exploded-view shots so the viewer is never asked to parse both at once.

## Style and techniques

- **Style:** `cutaway` — clean technical line art on drafting grid paper, Barlow Semi Condensed engineering sans, flat material fills (`steel`, `brass`, `iron`, `copper`, `glass`), coloured flows (`cold`, `hot`, `current`), restrained sound (`wonder` score, no comic sounds).
- **`counting`** (Shot 7): 1 power stroke highlighted out of 4 strokes (`1 power stroke in 4`).

## Film language

| Shot | Anchor | Scene | Size / Angle | Camera preset | Light | Transition |
|---|---|---|---|---|---|---|
| `s01` | `film.start` | `cylinder` | wide / high | `establish-push` (0.05) | `day` | — |
| `s02` | `l03` | `intake` | medium / high | `hold-breathe` (0.015) | `day` | `split` (`place`: casing opens onto the moving intake stroke) |
| `s03` | `l04` | `compress` | medium / high | `settle-on` (+50, 0.04) | `day` | — |
| `s04` | `l05` | `power` | medium / high | `hold-breathe` (0.015) | `focus-pool` | — |
| `s05` | `l07` | `timing` | close / high | `scale-in` (0.06) | `day` | `detail-view` (`scale`: enlarging the 2:1 timing gears) |
| `s06` | `l08` | `exploded` | wide / high | `hold-breathe` (0.015) | `day` | — |
| `s07` | `l09` | `ratio` | medium / high | `settle-on` (-50, 0.04) | `day` | — |
| `s08` | `l10` | `assembled` | wide / high | `reveal-pull` (0.06) | `day` | — |

Two transitions in ~75 seconds (within ≤ 2/min); neither lands on the hook or any key phrase. First drawing in `s01` starts at `0.35 s`.

## Music plan

- `scenedesk music compose --mood wonder` — clean, curious mechanical pulse under narration, ducked under speech and resolving as the engine reassembles.

## Facts and sources

- Nikolaus August Otto (1876): four-stroke compressed-charge internal combustion cycle (Intake, Compression, Power, Exhaust).
- Standard mechanical kinematics of four-stroke cycles: 4 strokes × 180° = 720° crankshaft rotation per complete cycle; camshaft rotates at 1/2 crankshaft speed (2:1 gear ratio); typical spark-ignition compression ratio ~10:1; 1 power stroke per 4 strokes with flywheel inertia bridging the remaining 3 strokes.

## Risks and notes

- Delivered in one-sentence mode with macOS system voice (`say:Daniel`) for local draft verification; Apple macOS SLA forbids redistributing system voice recordings, so no voice FLAC is exported.
