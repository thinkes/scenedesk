// Beat-grid timeline helpers for music-driven commercials, promos and landscape reels.
// Generates deterministic beat timestamps (`beats: number[]`) and optional drops (`drops: number[]`)
// that anchors.js resolves via `beat.<n>`, `bar.<n>`, and `drop.<n>`.

/**
 * Generate a regular musical beat grid.
 * @param {{ bpm: number, duration: number, offset?: number, beatsPerBar?: number, drops?: number[] }} opts
 */
export function buildBeatGrid({ bpm, duration, offset = 0, beatsPerBar = 4, drops = [] }) {
  if (!Number.isFinite(bpm) || bpm <= 0) throw new Error('bpm must be a positive number');
  if (!Number.isFinite(duration) || duration <= 0) throw new Error('duration must be a positive number');
  const step = 60 / bpm;
  const beats = [];
  for (let t = offset; t <= duration + 1e-6; t += step) {
    beats.push(Math.round(t * 1000) / 1000);
  }
  return {
    bpm,
    beatsPerBar,
    beats,
    drops: drops.map((d) => Math.round(Number(d) * 1000) / 1000).filter(Number.isFinite),
  };
}

/**
 * Build a standalone music/beat-driven timeline (for voice-free or minimal-voice commercials and landscape promos).
 */
export function beatTimeline({ bpm, duration, offset = 0, beatsPerBar = 4, drops = [] }) {
  const grid = buildBeatGrid({ bpm, duration, offset, beatsPerBar, drops });
  return {
    version: 1,
    duration: Math.round(duration * 100) / 100,
    gaps: { lead: 0, line: 0, chapter: 0, tail: 0 },
    lines: [],
    marks: [],
    ...grid,
  };
}
