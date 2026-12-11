# Treatment — 1978–2025 中国各省 GDP 47 年风云录

**Genre:** commercial pacing, told from a dataset · **Style:** `data-chronicle` · **Length:** 34 s at 60 fps, voiceless,
on a 108-beat grid · **Language:** Chinese · **Music:** `chrono-pulse`

Made in one-sentence mode: no person has read, watched or listened to this film yet.

## Topic cards or brief

| Field | |
|---|---|
| Topic | China's provinces by nominal GDP from 1978 to 2025: who led, who rose, who fell |
| The question | Which province was China's largest economy in 1978? (Shanghai: neither Guangdong nor Jiangsu) |
| The turn | Guangdong took first place in 1989 and has not given it up; the south-east coast climbed and the old industrial north-east fell |
| Hook | `1978 年省级 GDP 第一名` / `既不是广东，也不是江苏`, while the national total counts from 3,685 亿 to 140.2 万亿 |
| Pictures | none: every chart is drawn in code from one data module, `shots/series.js` |
| Platforms | a muted feed in 16:9; every fact is written on screen |

## Logline

In 1978 Shanghai led China's provinces; forty-seven years later Guangdong and Jiangsu each pass 14 万亿. A 34-second
race through the economy's move south and to the coast.

## Audience: understand / feel

Chinese-speaking viewers scrolling a feed with the sound off. Understand: the order of the provinces changed almost
completely, Guangdong has led since 1989, Zhejiang and Fujian climbed and Liaoning fell. Feel: a small surprise at the
question, momentum in the race, and the long view in the recap.

## Candidate structures (three)

1. **The race alone**, 34 seconds from 1978 to 2025. True to the data, but nothing tells a viewer why to keep watching.
2. **Question, race, recap**: ask who led in 1978, let the race answer it and show what came after, then draw all 47
   years at once. Chosen.
3. **Then and now**: two still charts side by side. Clear, but it throws away the motion that makes the turning
   points felt.

## Chosen structure and why

The second. The question earns the first three seconds, the race shows each change of leader as it happens, and the
recap turns a blur of overtakes into one picture of who rose and who fell.

## Beat sheet and time budget

| Time | Act | On screen |
|---|---|---|
| 0–3.2 s | the question | `数据编年史 · 1978 – 2025 · 47 年全景`; the two-line question; three cards counting: 1978 全国 GDP 3,685 亿, 2025 全国 GDP 140.2 万亿, 47 年名义扩张 约 380 倍 |
| 3.2–27.2 s | the race | the ten largest of the fifteen provinces tracked, year by year; the year and the national total; six milestones |
| 27.2–34 s | the recap | eight provinces' ranks among the fifteen, 1978 to 2025; one sentence of insight; the source and its notes |

The race reaches each milestone's year at 3.2 s (1978), 9.12 s (1989), 14.62 s (2001), 18.69 s (2010), 23.49 s (2020)
and 26.12 s (2025); the five after the first have `step` marks at those times, held to the data by a test.

## First image, last image

First: the question on frame 0, its cards already counting. Last: the 47-year ribbons with the insight and the source
held for about four seconds.

## Voice

None. The words on screen carry every fact; the music carries the pace.

## References: learn / do not take

Learn from data races in general: a year that is always visible, bars that carry their own labels, a milestone written
when its year arrives. Do not take any channel's palette, layout, music or data: the series here was assembled and
checked for this film, and the score is composed in code to its timeline.

## Style and techniques

`data-chronicle`: `kit.dataHook`, `kit.barRace` and `kit.bumpChart`, the year paced by `kit.series.pacedYear`. The
counting technique for the hook's cards.

## Film language

A tripod throughout: the data moves, the frame does not. A `data-wipe` (0.55 s) into the race (chapter: from the
question to the record) and into the recap (scale: from one year to all of them). Milestone banners glide in as their
year approaches; lead changes glow, never flash. 60 fps, so gliding bars do not judder.

## Music plan

`chrono-pulse`, bright, 108 beats a minute, no bed (silence is the floor). Two `portal` marks (3.2 s, 27.2 s) split the
arc into question, race and recap; a chime on each `step` mark.

## Facts and sources

| Years | Values | Source |
|---|---|---|
| 1978–2015 | provincial GDP, current jurisdictions (Sichuan without Chongqing) | National Bureau of Statistics, 分省年度数据, as republished year by year by 聚汇数据 (gotohui.com); Fujian 1979–1985 is not on those pages and is interpolated (15th of the 15 then, never on screen) |
| 2016–2019 | not in the series | no provincial series of one vintage was at hand; the race interpolates in log space between 2015 and 2020, writes `约` before those values and says so in the source line |
| 2020–2024 | provincial GDP, revised after the fifth economic census (2023) | National Bureau of Statistics |
| 2025 | preliminary figures | National Bureau of Statistics |
| all years | national GDP: 3,684.81 亿 in 1978 (latest vintage; 3,679 in the 2016 revision), 1,401,879.2 亿 in 2025 | National Bureau of Statistics |

Checked against the series (2026-12-10):

- 1978: Shanghai 272.81 亿, Jiangsu 249.24, Liaoning 229.2, Shandong 225.45; Guangdong fifth at 185.85.
- 1989: Guangdong 1,381.39 亿 passes Jiangsu 1,321.85 and Shandong 1,293.94, and leads in every year after (in the race
  as drawn, from mid-1988 on).
- 2025: Guangdong 145,846.76 亿, Jiangsu 142,351.50, Shandong 103,197.50.
- 1,401,879.2 / 3,684.81 = 380.4: the card says `约 380 倍` and `名义` (prices are not adjusted).
- Milestones: the Third Plenum in December 1978; WTO entry on 11 December 2001; China's GDP passed Japan's in 2010;
  by 2020 Guangdong (from 2019) and Jiangsu both exceeded 10 万亿.
- The recap ranks the fifteen provinces tracked, not all 31: Zhejiang 12th to 4th, Fujian 15th to 8th, Liaoning 3rd
  to 14th among them (nationally about 17th in 2025). Its subtitle says so.
- The fifteen are the thirteen largest provinces of 2025 with Liaoning and Heilongjiang, third and eighth in 1978. The
  race shows the ten largest of the fifteen each year; that these are the national top ten in every year rests on
  the yearbooks' rankings, not on this series, which holds only the fifteen.

## Risks

- Interpolated years taken for data: they are marked `约` on every value and named in the source line.
- Ranks within fifteen read as national ranks: the recap's subtitle names the fifteen.
- Nominal growth read as real growth: the card says `名义`.
- Revisions: the national total is not the sum of provinces, and vintages differ by span; each span keeps one source.
- Ten moving labels on a phone: bars carry names and values inside the safe area; the reading check holds the
  question and the source line long enough.

## How this film differs from the style's example

It is the style's example. A new data chronicle should not open on a "neither A nor B" question, reuse the three acts'
timing (3.2 / 24 / 6.8 s), or race provinces by GDP.
