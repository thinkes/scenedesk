// Speech bounds: where a line's speech starts and ends inside its audio, so each line is placed by its speech
// and not by the silence a provider adds around it.

/**
 * @param {Float32Array} pcm
 * @param {number} sampleRate
 * @param {{ thresholdDb?: number, windowMs?: number, marginMs?: number }} [options]
 * @returns {{ start: number, end: number }} seconds; the whole clip when nothing is above the threshold
 */
export function speechBounds(pcm, sampleRate, { thresholdDb = -45, windowMs = 10, marginMs = 30 } = {}) {
  const win = Math.max(1, Math.round((sampleRate * windowMs) / 1000));
  const threshold = 10 ** (thresholdDb / 20);
  let first = -1;
  let last = -1;
  for (let w = 0; w * win < pcm.length; w++) {
    let sum = 0;
    const end = Math.min(pcm.length, (w + 1) * win);
    for (let i = w * win; i < end; i++) sum += pcm[i] * pcm[i];
    const rms = Math.sqrt(sum / (end - w * win));
    if (rms >= threshold) {
      if (first < 0) first = w;
      last = w;
    }
  }
  const total = pcm.length / sampleRate;
  if (first < 0) return { start: 0, end: total };
  const margin = marginMs / 1000;
  const start = Math.max(0, (first * win) / sampleRate - margin);
  const end = Math.min(total, ((last + 1) * win) / sampleRate + margin);
  return { start: Math.round(start * 1e4) / 1e4, end: Math.round(end * 1e4) / 1e4 };
}
