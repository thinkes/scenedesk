# Symmetry diorama

Dead-center architectural symmetry, warm pastel dollhouse interiors, brass-ruled chapter cards, overhead flat-lay inventories, and lateral whip-pan cuts between adjacent rooms.

## Visual grammar

- **Symmetry is the rule.** Place subjects, doorways, pendant lamps, chapter placards and character silhouettes on the vertical center axis (`w / 2`). Break symmetry only by mirroring paired props equally left and right.
- **Flat-plane camera.** Prefer gentle centered pushes (`establish-push`, `hold-breathe`) and lateral whip transitions (`whip-slide`) over diagonal drifts.
- **Pastel discipline.** Pick one wall pastel per room (`blush`, `mint`, `paper`, `mustard`) and let `crimson` and `slate` carry the structural accents. Text stays crisp dark ink (`ink`, `#1b1f23`) on bright cream placards (`white`, `#fbf7f0`).
- **Chapter rhythm.** Open major acts with `kit.chapterCard` and pace inventories with `kit.flatlay` or `kit.placard`.

## Kit helpers

- `kit.stage({ key, wall, floor, arch, lamp, p, z })` — symmetrical dollhouse room with wainscot, central arch, brass pendant and proscenium border.
- `kit.chapterCard({ key, number, title, subtitle, x, y, w, h, p, z })` — centered cream title placard with double brass/crimson hairline frame.
- `kit.placard({ key, label, value, x, y, w, h, accent, p, z })` — brass-bordered hotel/museum plaque with corner rivets.
- `kit.flatlay({ key, items, y, p, z })` — symmetrical row of overhead flat-lay objects (`passport`, `key`, `compass`, `parcel`, `ticket`) with neat numbered captions.
- `kit.figure({ key, x, y, h, coat, hat, p, z })` — front-facing centered miniature character silhouette.
