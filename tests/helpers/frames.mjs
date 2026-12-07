// Reading test frames back.

/** The 12 blocks of the counter film (tests/fixtures/films/counter), read back as a number. */
export const readIndex = (frame, width = 320) => {
  let n = 0;
  for (let bit = 0; bit < 12; bit++) {
    const x = Math.round((bit + 0.5) * (width / 12));
    const i = (90 * width + x) * 3;
    if (frame[i] > 128) n |= 1 << bit;
  }
  return n;
};
