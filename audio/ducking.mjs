// Ducking: music and beds step aside while a line is spoken. Music drops by the genre's depth (sound.music.duck:
// 12 dB by default, a cue's own `duck` over it), beds 6 dB, from 0.15 s before a line to 0.35 s after it, with
// 0.25 s raised-cosine ramps, so the voice is always on top.
const rc = (x) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, x)));

/**
 * @param {object} timeline
 * @param {{ depth?: number, pre?: number, post?: number, ramp?: number }} [o]
 * @returns {(t: number) => number} the gain in dB at t
 */
export function duckGain(timeline, { depth = -12, pre = 0.15, post = 0.35, ramp = 0.25 } = {}) {
  // spans where the duck is fully down, merged when they touch
  const spans = [];
  for (const line of timeline.lines ?? []) {
    if (!line.words?.length && !line.audio) continue;
    const a = line.start - pre;
    const b = line.end + post;
    const last = spans.at(-1);
    if (last && a <= last[1] + ramp * 2) last[1] = Math.max(last[1], b);
    else spans.push([a, b]);
  }
  return (t) => {
    let k = 0;
    for (const [a, b] of spans) {
      if (t >= a && t <= b) return depth;
      if (t < a && t > a - ramp) k = Math.max(k, rc((t - (a - ramp)) / ramp));
      if (t > b && t < b + ramp) k = Math.max(k, rc(1 - (t - b) / ramp));
    }
    return k === 0 ? 0 : depth * k;
  };
}

/** The beds' duck: half as deep. */
export const bedGain = (timeline) => duckGain(timeline, { depth: -6 });
