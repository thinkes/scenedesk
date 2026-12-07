# Treatment — The Map That Stopped a Plague

## Topic cards

| Field | Card 1 (recommended) | Card 2 | Card 3 |
|---|---|---|---|
| Title | The Map That Stopped a Plague | The Telegram That Brought America Into War | The Forgotten Number on a Ration Card |
| The question | How did one doctor prove cholera travelled in water before anyone could see a germ? | How did British codebreakers reveal the Zimmermann Telegram without exposing their wiretap? | How did a single tally sheet reveal how Britain survived rationing? |
| The turn | Two anomalies on the map — healthy brewers beside the pump and a dead widow miles away — settled the argument. | Showing the decoded wire directly would warn Germany to change its cipher. | Public health actually improved on several metrics under strict rationing. |
| Why now | Foundational story of evidence over consensus; tailor-made for maps, ledgers, pins, threads and a loupe. | Strong archive story. | Strong ledger story. |
| Hook | In ten days of September eighteen fifty four, cholera killed more than five hundred people on a single street in London. | In January nineteen seventeen, a single coded telegram crossed the Atlantic and changed a world war. | In nineteen forty, a small brown booklet decided what every family in Britain could eat. |
| Pictures | Code-drawn archive light table: death ledger, Soho map, newspaper clipping, parish letter, index cards, loupe, pins, red thread, rubber stamp, archival tags with real published citations. | Code-drawn telegrams and cipher sheets. | Code-drawn ration ledgers and cards. |
| Facts | 1854 Broad Street cholera outbreak (>500 fatal attacks in 10 days, Aug 31 – Sep 10, 1854); Lion Brewery on Broad Street (>70 workers, zero cholera deaths, drank beer); Susannah Eley in Hampstead (died 2 Sep 1854 after drinking carted Broad Street water); St James's Parish Board of Guardians met 7 Sep 1854; pump handle removed 8 Sep 1854 (John Snow, *On the Mode of Communication of Cholera*, 2nd ed., 1855). | Zimmermann Telegram, Jan 16, 1917; Room 40. | UK Ministry of Food, Jan 1940. |
| Risks | Never invent fake catalogue numbers: cite real historical records (General Register Office Weekly Return, Sep 1854; John Snow, 1855; St James's Parish, Sep 1854). Note historically that the outbreak was already declining as residents fled, though removing the handle prevented renewed infection. | Needs careful archive sourcing. | Nuanced nutrition stats. |

**Choice:** Card 1. Every beat comes directly from real archival records laid on a light table: a death register, a street map, two outlier case records, and a parish decision.

## Audience

Curious general viewers who enjoy historical mysteries and want to see how evidence changes minds.

- **Feel:** Quiet urgency and gravity at the opening ledger, detective focus under the desk lamp and loupe, decisive relief when the stamp hits the parish order.
- **Understand:** Looking closely at anomalies — who escaped at the centre and who fell far away — can prove a cause even before microscopes identify it.

## Three candidate structures

1. **Biography of John Snow:** Childhood in York -> anaesthesia -> cholera -> legacy. *Rejected:* spreads thin over 70 seconds.
2. **Chronological diary day by day:** Aug 31, Sep 1, Sep 2… Sep 8. *Rejected:* flattens the detective logic of the two anomalies.
3. **Records on the table — Outbreak -> Map & Loupe -> Two Anomalies -> Decision (chosen):** Opens on the death register, moves onto the Soho map under the loupe, pins down the two decisive outlier records (Lion Brewery and Hampstead), and closes with the September 8 parish action.

## References

- **Errol Morris documentary graphics & museum light-table exhibits:** Learn letting primary documents sit quiet while a single red mark directs the eye. Do not overcrowd the desk.
- **Edward Tufte, *Visual Explanations* (on John Snow's 1855 map):** Learn highlighting the cluster *and* the two outliers rather than treating the map as mere decoration.

## Style and techniques

- **Style:** `archive` — evenly lit light table seen strictly from above (`angle: 'top'`), documents sliding onto the surface, Courier Prime typed labels, EB Garamond titles, archival red grease pencil, pins, thread, loupe and rubber stamp.
- **`side-by-side`** (Shot 2): *Miasma (Bad Air)* vs *Waterborne (John Snow)*.
- **`counting`** (Shot 5): 7 dots standing for 70+ Lion Brewery workers beside the pump — zero turn red (`0 deaths`).

## Film language

| Shot | Anchor | Scene | Size / Angle | Camera preset | Light / Air | Transition |
|---|---|---|---|---|---|---|
| `s01` | `film.start` | `register` | wide / top | `establish-push` (0.05) | `overcast`, `dust-in-light` | — |
| `s02` | `l02` | `theories` | medium / top | `hold-breathe` (0.015) | `overcast` | — |
| `s03` | `l03` | `soho-map` | wide / top | `settle-on` (+55, 0.04) | `focus-pool` | — |
| `s04` | `l04` | `pump-loupe` | close / top | `hold-breathe` (0.012) | `focus-pool` | `loupe-zoom` (`scale`: into the Broad Street pump cluster) |
| `s05` | `l05` | `brewery` | medium / top | `settle-on` (-55, 0.04) | `day` | — |
| `s06` | `l07` | `hampstead` | medium / top | `hold-breathe` (0.015) | `focus-pool` | — |
| `s07` | `l08` | `guardians` | medium / top | `scale-in` (0.05) | `night-lamp` | `light-dim` (`chapter`: evening of 7 Sep 1854 before the parish board) |
| `s08` | `l10` | `proven` | wide / top | `reveal-pull` (0.06) | `day` | — |

Two transitions in ~75 seconds (within ≤ 2/min); neither lands on the hook or any key phrase. First document lands at `0.35 s`.

## Music plan

- `scenedesk music compose --mood calm` — spare, steady pulse that gives the light table documentary weight, ducked under every line.

## Facts and sources

- John Snow, *On the Mode of Communication of Cholera*, 2nd ed. (London: John Churchill, 1855), pp. 38–46: Broad Street outbreak (>500 fatal attacks in 10 days starting August 31, 1854); Lion Brewery on Broad Street (>70 workmen, zero cholera deaths, daily malt liquor allowance); Susannah Eley of West End, Hampstead (died September 2, 1854 after drinking carted Broad Street water); Board of Guardians of St James's Parish meeting on September 7 and removal of pump handle on September 8, 1854.
- General Register Office, *Weekly Return of Births and Deaths in London*, September 1854: source of fatal addresses Snow plotted.

## Risks and notes

- Delivered in one-sentence mode with macOS system voice (`say:Daniel`) for local draft verification; Apple macOS SLA forbids redistributing system voice recordings, so no voice FLAC is exported.
- Every tag and label on the table cites real published historical sources; zero fabricated archive catalogue numbers and zero generated fake photographs.
