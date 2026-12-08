// Bars 9–10 (14.29–18.10 s): bass drop back in — 8 rapid-fire genre & craft hits on every beat.
const BEAT = 60 / 126;
const CARDS = [
  { t0: 0, t1: 1, text: 'WATCH.', theme: 'accent' },
  { t0: 1, t1: 2, text: 'INK.', theme: 'dark' },
  { t0: 2, t1: 3, text: 'SKETCH.', theme: 'dark' },
  { t0: 3, t1: 4, text: 'TYPE.', theme: 'light' },
  { t0: 4, t1: 5, text: 'FRAME.', theme: 'light' },
  { t0: 5, t1: 6, text: 'CUT.', theme: 'dark' },
  { t0: 6, t1: 7, text: 'MIX.', theme: 'dark' },
  { t0: 7, t1: 8.5, text: 'MASTER.', theme: 'accent', accentBar: true },
];

export function draw(f) {
  const b = f.lt / BEAT;
  const found = CARDS.findIndex((c) => b >= c.t0 && b < c.t1);
  const idx = found < 0 ? CARDS.length - 1 : found;
  const c = CARDS[idx] ?? CARDS.at(-1);
  const p = Math.min(1, Math.max(0.05, (b - c.t0) / 0.3));
  f.kit.stomp({ key: `s5-${idx}`, text: c.text, theme: c.theme, accentBar: c.accentBar, p });
}
