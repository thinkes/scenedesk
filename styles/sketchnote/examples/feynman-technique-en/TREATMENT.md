# Treatment — How to Know If You Actually Understand Something

## Topic cards

| Field | Card 1 (recommended) | Card 2 | Card 3 |
|---|---|---|---|
| Title | How to Know If You Actually Understand Something | Why Most Checklists Fail | Spaced Repetition on One Page |
| The question | How can you tell whether you understand an idea or only recognize its name? | Why do experts still miss obvious steps? | Why do you forget almost everything you read in a week? |
| The turn | Highlighting feels like learning, but a blank page exposes every gap in seconds. | A checklist is not a manual: it catches the five steps everyone skips. | Waiting until you almost forget makes the memory stick twice as hard. |
| Why now | Timeless study and work skill; fits one notebook page cleanly. | Evergreen work method. | Evergreen study method. |
| Hook | You can know the name of a bird in every language on earth, and still know nothing about the bird. | Surgeons with twenty years of training still missed the same five steps. | Rereading your notes feels productive, and it is one of the weakest ways to remember. |
| Pictures | 100% code-drawn sketchnote: boxes, banners, icons, star person, highlighter, summary page. | Code-drawn checklists and icons. | Code-drawn forgetting curve and cards. |
| Facts | Feynman's father's bird-name lesson (*The Making of a Scientist*, 1966 lecture / 1988 book); Feynman's MIT "Notebook of Things I Don't Know About" (James Gleick, *Genius*, 1992); the four-step study method distilled later from Feynman's practice. | Atul Gawande, *The Checklist Manifesto* (2009); WHO 2009 surgical checklist study. | Hermann Ebbinghaus (1885); Cepeda et al. (2006) spacing meta-analysis. |
| Risks | Attributing the four-step name directly to Feynman himself: frame it accurately as the test inspired by Feynman's habit, not a trademarked lecture of his. | Needs careful statistics sourcing. | Curve numbers vary by task. |

**Choice:** Card 1. It has a crisp opening image (knowing a bird's name vs knowing the bird), a real reversal (gaps are the prize, not the failure), and naturally builds a single one-page summary.

## Audience

Students, readers and engineers who highlight books and still go blank when asked to explain an idea.

- **Feel:** Mild recognition and embarrassment at the start ("I do that"), then clarity and energy as the four-step test takes shape, ending with quiet confidence looking at one clean page.
- **Understand:** Fluency with jargon is an illusion of competence; explaining an idea simply on a blank sheet exposes exact gaps, and closing only those gaps builds real ownership.

## Three candidate structures

1. **Four numbered tips straight through:** Step 1, Step 2, Step 3, Step 4. *Rejected:* reads like a checklist, no tension before step 1.
2. **A biography of Feynman's career:** Childhood -> MIT -> Los Alamos -> Nobel -> study tip. *Rejected:* too broad for 65 seconds and belongs in archive/story, not sketchnote.
3. **Illusion -> Four-step loop -> The whole page (chosen):** Open on the bird-name illusion (Act 1), walk through the four-step blank-page test as zones of one notebook page (Act 2), then tie back to Feynman's MIT notebook and pull back to show the completed one-page summary (Act 3).

## References

- **Mike Rohde, *The Sketchnote Handbook*:** Learn container hierarchy (banner for title, clouds for problems, rounded boxes for steps) and one-page spatial planning. Do not clutter every line with a doodle.
- **Veritasium / 3Blue1Brown explanatory pacing:** Learn opening on a concrete contrast before naming the method. Do not drift into long math derivations.

## Page plan (planned before the shots)

The final summary page is one dot-grid sheet arranged in a 2×2 flow under a top ribbon banner:
- **Top banner:** *TEST WHAT YOU KNOW*
- **Top-left (cloud):** *The Illusion — Name ≠ Knowing*
- **Top-right (steps 1–2):** *1. Plain Words* -> *2. Find Gaps*
- **Bottom-left (steps 3–4):** *3. Re-read Source* -> *4. Simplify*
- **Bottom-right (starburst sticker):** *OWN IT* + notebook icon

## Style and techniques

- **Style:** `sketchnote` — fineliner on dot-grid paper, teal accent, yellow highlighter, grey marker shadows, Caveat hand lettering. Zero generated images needed.
- **`side-by-side`** (Shot 2): *Knowing the name* (book + jargon tags) vs *Knowing the thing* (person + bulb/action).
- **`counting`** (Shot 5): 8 concept dots with 3 highlighted in teal — "3 gaps found", making "only the gaps" visual.
- **`relation-map`** (Shot 6): 4-node cycle (Explain -> Spot Gaps -> Re-read -> Simplify) showing it is an iterative loop.

## Film language

| Shot | Anchor | Scene | Size / Angle | Camera preset | Light | Transition |
|---|---|---|---|---|---|---|
| `s01` | `film.start` | `bird` | wide / eye | `establish-push` (0.05) | `day` | — |
| `s02` | `l02` | `compare` | medium / eye | `hold-breathe` (0.015) | — | — |
| `s03` | `l03` | `highlight` | medium / eye | `settle-on` (+60, 0.04) | — | — |
| `s04` | `l04` | `step1` | medium / eye | `hold-breathe` (0.015) | — | `highlight-wipe` (`chapter`: illusion ends, the method starts) |
| `s05` | `l06` | `gaps` | medium / eye | `settle-on` (-60, 0.04) | — | — |
| `s06` | `l07` | `loop` | wide / top | `hold-breathe` (0.015) | — | — |
| `s07` | `l08` | `simplify` | medium / eye | `scale-in` (0.06) | — | — |
| `s08` | `l09` | `summary` | wide / eye | `summary-pull` (negative push `-0.72` revealing whole page) | `day` | `pan-along` (`place`: across the sheet to the whole notebook page) |

Two transitions in ~65 seconds (within ≤ 2/min); neither lands on the hook or any key phrase. First drawing in `s01` starts at `0.35 s` so foley has clean pre-roll.

## Music plan

- `scenedesk music compose --mood bright` — light, buoyant score under the narration, ducked 12 dB under speech, breathing during chapter pauses and resolving cleanly during the final `summary-pull` hold.

## Facts and sources

- Richard P. Feynman, *"The Making of a Scientist"*, adapted from his 1966 NSTA address, published in *"What Do You Care What Other People Think?"* (W. W. Norton, 1988): his father's lesson on the difference between knowing the name of a bird in every language and knowing the bird.
- James Gleick, *Genius: The Life and Science of Richard Feynman* (Pantheon, 1992): Feynman's MIT notebook labelled *"Notebook of Things I Don't Know About"*.

## Risks and notes

- Delivered in one-sentence mode with macOS system voice (`say:Daniel`) for local draft verification; Apple macOS SLA forbids redistributing system voice recordings, so no voice FLAC is exported.
- No existing sketchnote example exists yet; this film establishes the style's reference example and differs from `sunk-cost-en` (stick-figure) in visual grammar, one-page summary structure, `summary-pull` ending, and topic domain.
