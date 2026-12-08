// Bars 3–4 (3.81–7.62 s): rapid-fire pain points on every beat.
const BEAT = 60 / 126;
const CARDS = [
  { t0: 0, t1: 1, text: 'NO', theme: 'dark' },
  { t0: 1, t1: 2, text: 'TIMELINE', theme: 'dark' },
  { t0: 2, t1: 4, text: 'DRAGGING.', theme: 'light', accentBar: true },
  { t0: 4, t1: 5, text: 'NO', theme: 'dark' },
  { t0: 5, t1: 6, text: 'KEYFRAME', theme: 'dark' },
  { t0: 6, t1: 8.5, text: 'GUESSING.', theme: 'accent', accentBar: true },
];

export function draw(f) {
  const b = f.lt / BEAT;
  const found = CARDS.findIndex((c) => b >= c.t0 && b < c.t1);
  const idx = found < 0 ? CARDS.length - 1 : found;
  const c = CARDS[idx] ?? CARDS.at(-1);
  const p = Math.min(1, Math.max(0.05, (b - c.t0) / 0.32));
  f.kit.stomp({ key: `s2-${idx}`, text: c.text, theme: c.theme, accentBar: c.accentBar, p });
}
