# Film noir chiaroscuro

High-contrast 1940s silver-gelatin monochrome cinema: slashing venetian-blind shadows, rain-streaked office glass, fedora and desk-lamp silhouettes, typed detective dossiers, and stark voiceover monologues.

## Visual grammar

- **Chiaroscuro first.** Let at least half of the frame stay deep shadow (`#040507` to `#090a0d`) so a single light wedge, lamp cone, or illuminated dossier commands the eye.
- **Automatic monochrome.** The built-in `noir` grade pass desaturates imported photos and video clips into cohesive silver-gelatin black-and-white with 35mm grain and vignette.
- **Layer blinds behind text.** Keep `kit.blinds` on `z >= 1.1` behind `kit.dossier` and `kit.monologue` (`z: 0.6`) so copy stays razor-sharp against high-contrast slats.
- **Pacing.** Use slow holds (`hold-breathe`), tense pushes (`establish-push`), and deliberate `fade-black` chapter rests.

## Kit helpers

- `kit.shadowRoom({ windowSide, p, z })` — dark interior sliced by a bright angled window beam and cast blind shadows.
- `kit.blinds({ alpha, count, z })` — diagonal venetian-blind shadow bars across the scene.
- `kit.rainWindow({ alpha, t, z })` — animated rain streaks rolling down dark glass.
- `kit.silhouette({ key, kind, x, y, h, p, z })` — `'detective'`, `'lamp'`, or `'streetlamp'` chiaroscuro silhouettes with silver rim light.
- `kit.dossier({ key, header, lines, stamp, x, y, w, h, p, z })` — illuminated typewriter case file card with optional bold stamp.
- `kit.monologue({ key, text, attribution, x, y, p, z })` — silver serif voiceover caption over a soft dark scrim.
