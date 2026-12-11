// Bars 1–2 (0–3.81 s): eight words, one a beat, dead centre: the call that starts a take, then the promise in three
// pairs.
const BEAT = 60 / 126;
const CARDS = [
  { t0: 0, t1: 1, text: 'ROLL', theme: 'dark' },
  { t0: 1, t1: 2, text: 'CAMERA.', theme: 'dark', accentBar: true },
  { t0: 2, t1: 3, text: 'ONE', theme: 'light' },
  { t0: 3, t1: 4, text: 'SENTENCE.', theme: 'light', accentBar: true },
  { t0: 4, t1: 5, text: 'TEN', theme: 'accent' },
  { t0: 5, t1: 6, text: 'STYLES.', theme: 'accent' },
  { t0: 6, t1: 7, text: 'ZERO', theme: 'dark' },
  { t0: 7, t1: 8.5, text: 'SLIDES.', theme: 'dark', accentBar: true },
];

export function draw(f) {
  const b = f.lt / BEAT;
  const found = CARDS.findIndex((c) => b >= c.t0 && b < c.t1);
  const idx = found < 0 ? CARDS.length - 1 : found;
  const c = CARDS[idx] ?? CARDS.at(-1);
  const p = Math.min(1, Math.max(0.05, (b - c.t0) / 0.35));
  f.kit.stomp({ key: `s1-${idx}`, text: c.text, theme: c.theme, accentBar: c.accentBar, p });
}
