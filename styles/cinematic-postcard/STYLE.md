# Cinematic postcard

The invariants of the style. What a film may change is in `style.json`; how to draw it is in `engine/`. Made for
destination films, cultural showcases, seasonal reels and brand anthems (`genre: commercial`) that speak through
full-bleed living photography, rhythmic match-cuts and an accelerating orchestral score rather than narration or slides.

## 1. Subject first: one living world, four to six visual facets

- **One unmistakable subject, never a wallpaper reel.** Commit to **one real, concrete subject** — four seasons, a
  city from dawn to midnight, a craft from earth to fire, a journey across coastlines — where a viewer watching muted
  without text knows immediately what the film is about. Never glue unrelated pretty shots onto a hollow slogan.
- **Four to six distinct living visual facets (no catalogue monotony).** Break the subject into genuinely different
  real-world locations, scales, textures and light (blossoms, misty hills, ocean surf, sunlit fields, autumn canopy,
  hearth fire, snow ridges, warm human hands). **Never** string together dozens of sterile studio/museum grey-table
  object cutouts back-to-back — even when unique, identical tabletop framing feels intensely repetitive.
- **1-to-1 unique plate discipline.** Every cut reveals a **brand-new** 16:9 full-bleed photograph or video clip
  (`kit.matchPlate`). Never loop 10–12 images across 30+ cuts. Aim for **24–30 unique plates** in a 24 s anthem.
- **Curate on a contact sheet BEFORE rendering.** Whether sourcing CC0/public-domain landscapes, real shoots or
  generated plates, visually inspect candidate thumbnails side-by-side first; reject cluttered frames, watermarks,
  awkward human crops, hard borders and adjacent near-duplicates.
- **Full-bleed cinema, zero chrome.** Never add rounded cards, pills, progress bars, drop-shadow title boxes or HUD
  lines. Give every plate subtle living motion (`scaleFrom: 1.02, scaleTo: 1.07` or gentle drift) and optional
  `kit.atmosphereGlow` so still photographs feel filmed in real air.

## 2. Rhythm: exact bar alignment and five-act acceleration

Cut directly to a 4-beat bar grid (`scenedesk timeline <film> --bpm 100 --duration 24` = **10 exact 2.40 s bars**)
and score with the `anthem` sound world (`scenedesk music compose <film> --world anthem --gain=-3`), setting `phase`
marks in `timeline.json` (`act2`, `act3`, `climax`, `release`) right on bar downbeats so every visual shift hits on a
musical chord change:

1. **Establish (Bar 1, 1 shot, ~2.4 s):** one tranquil, iconic wide shot with **no text**, breathing in with concert
   cello fifths and harp.
2. **Awaken (Bars 2–3, 4 × 2-beat cuts, ~4.8 s):** unhurried opening facet cut every two beats to real concert bass
   drum, wooden claves and upright piano.
3. **Accelerate (Bars 4–7, 1-beat cuts, ~9.6 s):** cuts tighten to every beat across the remaining facets as strings
   and tambourine drive forward; a 4 s cinema tension riser (`cine-riser-4s`) starts climbing in Bar 7.
4. **Climax kaleidoscope (Bar 8, 8 × ½-beat cuts, ~2.4 s):** double-time concert snare & bass drum crescendo over 8
   **fresh, unseen** plates cycling across every facet, ending on a graphic match-cut into the finale. **No text** on
   half-beat cuts. Keep adjacent luminances smoothly stepped so opposing flips stay safely below three per second
   (`flashes`).
5. **Silent echoing release (Bars 9–10, ~4.8 s):** `light-bloom` (`0.55 s`) lands on `cine-sub-drop`, `cine-gong-swell`,
   crystalline glockenspiel chime and open piano over one serene, wide horizon holding the final wordmark.

## 3. Typography: three to five words, locked sightline, adaptive polarity

- **Less is louder.** Carry a 24 s anthem with **3 to 5 editorial words** (one short chapter word per facet plus one
  quiet closing title). Never narrate what the picture already shows; avoid subtitles in voiceless spots unless a
  profile asks for them.
- **Locked upper-sky sightline (`kit.arcTitle`).** Set `EB Garamond` (Latin) or `LXGW WenKai` (CJK) at `0.075–0.084 h`,
  curved gently along one rock-steady sightline (`y ≈ 0.30–0.32`) across chapter cuts using the same `key` per chapter
  so words stay anchored while scenes transform beneath them. Never place letters directly over a sun, moon or busy peak.
- **Adaptive polarity, never boxes.** Switch `polarity: 'light'` (ivory `#f8f5ee`) over dark foliage/water/night and
  `polarity: 'dark'` (ink `#151412`) over bright mist/snow/sunset skies. Keep optical `lift` subtle (`0.10–0.28`) so no
  dusky halo oval ever appears on open sky.
- **Uncluttered finale (`kit.horizonWord`).** Place the closing title inside pure open sky or a uniform cloud/water
  band where zero ridges intersect any glyph. Words and numbers are always drawn by code, never by an image generator.

## 4. Camera, transitions and sound

- **Hard cuts carry 90%+ of the film.** Give each distinct location its own `scene` id; reserve `light-bloom` (`0.55 s`)
  for the Act V release and `horizon-dissolve` (`0.95 s`) for contemplative passages. Keep push within `depth.maxPush`
  (`0.14`).
- **Voiceless-first cinema sound.** Uses bundled CC0 VSCO-2-CE concert samples (`library/audio/samples/`) and
  `scenedesk-cinema-v1` FX (`pack:cine-wind-dawn`, `pack:cine-whoosh-deep`, `pack:cine-riser-4s`, `pack:cine-sub-drop`,
  `pack:cine-gong-swell`). When the user has mounted a private library (`scenedesk library audio-dir`), search it via
  `scenedesk library search` for custom transitions/beds in private films. Never add synthetic system TTS voiceovers.

## 5. Mandatory one-sentence self-critique before delivery

Before running final `render` and `deliver`, generate `scenedesk storyboard <film> --contact 0.6` and full-res
`scenedesk still` frames for every titled act + finale + cover, and inspect them with your own eyes: fix any repeated
plate, grey-table monotony, sun/peak text collision or dark halo smudge before delivering. Record every asset's real
licence and credit under `art/manifest.json` (`{ "assets": { ... } }`) so `out/CREDITS.md` is complete and honest.
