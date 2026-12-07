// Sound (§6.14): each placed foley or transition cue peaks between its event and two frames after it (never
// before what is seen); a sustained sound (placed by its start, see audio/foley.mjs) starts in that window
// instead. Each sound is measured on its own, as placed (its take, rate and start), so a neighbour that overlaps
// it cannot be mistaken for it; without the takes, the foley stem is read. More than 8 cues in any 10 s is
// crowded (a warning); stings follow the
// style (sound.stings: perFilm or perMinute, and comic: false refuses comic sounds); a sting may not land on the
// hook or a marked key phrase. A lightning flash with its thunder is one sting.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { onsetTime, peakTime } from '../audio/dsp.mjs';
import { resample } from '../audio/foley.mjs';
import { resolveSound } from '../audio/sounds.mjs';
import { readWav } from '../lib/wav.mjs';

const SR = 48000;
const overlaps = (a0, a1, b0, b1) => a0 < b1 && b0 < a1;

/** The loudest 5 ms window of x between two times, in seconds. */
function envelopePeak(x, from, to) {
  const w = Math.round(0.005 * SR);
  let best = -1;
  let at = from;
  for (let a = Math.max(0, Math.round(from * SR)); a + w <= Math.min(x.length, Math.round(to * SR)); a += Math.round(w / 2)) {
    let s = 0;
    for (let i = a; i < a + w; i++) s += x[i] * x[i];
    if (s > best) {
      best = s;
      at = (a + w / 2) / SR;
    }
  }
  return at;
}

/**
 * @param {{ placed: object[], foley?: Float32Array, measure?: (p: object) => { peak: number, onset: number }, fps: number,
 *   duration: number, marks?: object[], stings?: object }} o measure: each placed sound, measured on its own
 */
export function soundFindings({ placed, foley, measure, fps, duration, marks = [], stings = {} }) {
  const items = [];
  const sorted = [...placed].sort((a, b) => a.start - b.start);
  sorted.forEach((p, i) => {
    const byOnset = p.align === 'onset';
    let at;
    if (measure) {
      const m = measure(p);
      at = byOnset ? m.onset : m.peak;
    } else {
      const next = sorted[i + 1]?.start ?? Infinity;
      at = envelopePeak(foley, p.start, Math.min(p.start + 0.6, next, duration));
    }
    const early = at < p.t - 0.25 / fps;
    const late = at > p.t + 2 / fps;
    const what = byOnset ? 'starts' : 'peaks';
    if (early || late) items.push({ kind: 'sync', status: 'fail', type: p.type, t: p.t, [byOnset ? 'onset' : 'peak']: Math.round(at * 1000) / 1000, message: `${p.type} at ${p.t.toFixed(3)} s ${what} at ${at.toFixed(3)} s: ${early ? 'before what it belongs to is seen' : 'more than two frames late'}` });
  });
  for (let i = 0; i < sorted.length; i++) {
    const inWindow = sorted.filter((p) => p.start >= sorted[i].start && p.start < sorted[i].start + 10).length;
    if (inWindow > 8) {
      items.push({ kind: 'density', status: 'warn', from: sorted[i].start, count: inWindow, message: `${inWindow} sounds in the 10 s from ${sorted[i].start.toFixed(1)} s: crowded` });
      break;
    }
  }
  const stingList = sorted.filter((p) => p.layer === 'sting');
  const allowed = typeof stings.perFilm === 'number' ? stings.perFilm : typeof stings.perMinute === 'number' ? Math.ceil((stings.perMinute * duration) / 60) : Infinity;
  items.push({ kind: 'stings', status: stingList.length > allowed ? 'fail' : 'pass', count: stingList.length, allowed: Number.isFinite(allowed) ? allowed : null, message: `${stingList.length} sting(s)${Number.isFinite(allowed) ? `, at most ${allowed}` : ''}` });
  if (stings.comic === false) {
    for (const p of sorted.filter((x) => x.layer === 'comic')) items.push({ kind: 'comic', status: 'fail', t: p.t, sound: p.sound, message: `${p.sound} at ${p.t.toFixed(2)} s is a comic sound, and this style has none` });
  }
  for (const p of stingList) {
    for (const m of marks.filter((x) => x.kind === 'hook' || x.kind === 'key')) {
      if (overlaps(p.t, p.t + 1, m.start, m.end)) items.push({ kind: 'sting-overlap', status: 'fail', t: p.t, message: `the sting at ${p.t.toFixed(2)} s lands on the ${m.kind} "${m.phrase}"` });
    }
  }
  const fails = items.filter((i) => i.status === 'fail');
  const warns = items.filter((i) => i.status === 'warn');
  return {
    name: 'sound',
    status: fails.length ? 'fail' : warns.length ? 'warn' : 'pass',
    summary: fails.length ? fails.map((i) => i.message).join('; ') : warns.length ? warns.map((i) => i.message).join('; ') : `${sorted.length} placed sound(s) in sync; ${stingList.length} sting(s)`,
    items,
  };
}

export async function run(film) {
  const placedFile = join(film.dir, 'sound', 'foley.json');
  const foleyFile = join(film.dir, 'mix', 'foley.wav');
  if (!existsSync(placedFile) || !existsSync(foleyFile)) return { name: 'sound', status: 'info', summary: 'no mix yet: run `scenedesk mix`', items: [] };
  const [l, r] = readWav(foleyFile).channels;
  const foley = Float32Array.from(l, (v, i) => v + (r?.[i] ?? 0));
  const placed = JSON.parse(readFileSync(placedFile, 'utf8'));
  // each placed sound as it plays: its take at its rate, from its start
  const takes = new Map();
  for (const p of placed) if (!takes.has(p.sound)) takes.set(p.sound, (await resolveSound(p.sound)).takes);
  const measure = (p) => {
    const pcm = resample(takes.get(p.sound)[p.variant].pcm, p.rate);
    return { peak: p.start + peakTime(pcm), onset: p.start + onsetTime(pcm) };
  };
  return soundFindings({
    placed, foley, measure, fps: film.json.fps ?? 24, duration: film.timeline?.duration ?? l.length / SR,
    marks: film.timeline?.marks ?? [], stings: film.settings?.sound?.stings ?? {},
  });
}
