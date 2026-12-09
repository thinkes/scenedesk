// Stillness: the picture never stands still for longer than the genre allows (ffmpeg's freezedetect: no pixel
// moves by more than 0.3 %), except for the hold on the last image. Stillness is a tool (a pillow shot, a breath
// before a turn), but a long one under the voice reads as a slide or a stalled render, and in the opening it loses
// the viewer. A freeze-frame keeps moving through what it annotates (recipe `freeze-annotate`). The limit is
// `checks.stillness.maxSeconds`: 6 s in an explainer, 3 in a commercial, 10 in cinema, 8 in a documentary. A
// held picture is for a person to judge, so the check warns.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { runFfmpeg } from '../lib/ffmpeg.mjs';

/** The frozen spans in ffmpeg's freezedetect log; a span still open at the end runs to `duration`. */
export function freezeSpans(stderr, duration) {
  const spans = [];
  let open = null;
  for (const m of String(stderr).matchAll(/freeze_(start|end):\s*([\d.]+)/g)) {
    const at = Number(m[2]);
    if (m[1] === 'start') open = at;
    else if (open !== null) {
      spans.push({ from: open, to: at });
      open = null;
    }
  }
  if (open !== null && Number.isFinite(duration)) spans.push({ from: open, to: duration });
  return spans.map((s) => ({ ...s, duration: Math.round((s.to - s.from) * 100) / 100 }));
}

export function freezeVerdict(spans, { duration, maxSeconds = 6 } = {}) {
  // the last image is meant to hold: a freeze that runs to the end is the film's ending, not a stall
  const items = spans.filter((s) => s.duration > maxSeconds && !(Number.isFinite(duration) && duration - s.to < 0.25));
  return {
    name: 'stillness',
    status: items.length ? 'warn' : 'pass',
    summary: items.length
      ? `${items.map((s) => `the picture stands still from ${s.from.toFixed(1)} to ${s.to.toFixed(1)} s (${s.duration.toFixed(1)} s)`).join('; ')}; this genre suggests at most ${maxSeconds} s: give it a slow push, a reveal or a cut on the line it carries`
      : `the picture never stands still for more than ${maxSeconds} s before the last image`,
    items: items.map((s) => ({ ...s, maxSeconds })),
  };
}

export async function run(film) {
  const file = [join(film.dir, 'out', 'film.mp4'), join(film.dir, 'out', 'picture.mp4')].find(existsSync);
  if (!file) return { name: 'stillness', status: 'info', summary: 'no rendered film yet', items: [] };
  const maxSeconds = film.settings?.checks?.stillness?.maxSeconds ?? 6;
  const { stderr } = await runFfmpeg(['-nostats', '-i', file, '-vf', `freezedetect=n=0.003:d=${Math.max(0.5, maxSeconds)}`, '-an', '-f', 'null', '-']);
  const duration = Number(/Duration:\s*(\d+):(\d+):([\d.]+)/.exec(stderr)?.slice(1).reduce((s, x, i) => s + Number(x) * [3600, 60, 1][i], 0));
  return freezeVerdict(freezeSpans(stderr, duration), { duration, maxSeconds });
}
