// Sound (§6.14): each placed foley or transition cue peaks between its event and two frames after it (never
// before what is seen); a sustained sound (placed by its start, see audio/foley.mjs) starts in that window
// instead. Each sound is measured on its own, as placed (its take, rate and start), so a neighbour that overlaps
// it cannot be mistaken for it; without the takes, the foley stem is read. More than 8 sound events in any 10 s,
// counted as an ear groups sounds (soundGestures), is crowded (a warning); stings follow the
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

const LAYERED = 0.06; // sounds starting this close are one hit
const SAME_MOMENT = 0.02; // sounds placed for events this close are one hit, however their attacks are offset
const FLURRY = 0.3; // a run this quick is one gesture in any rhythm
const PULSE = 0.8; // a run this slow is one gesture only at a steady pace

/**
 * Placed sounds grouped as an ear hears them. The ear follows each kind of sound as its own line, through the others:
 * on a line, three or more hits are one gesture when they come quickly (each within 0.3 s of the last, in any rhythm:
 * a roll, a count that speeds up) or at a steady pace (at most 0.8 s apart, each gap within a quarter of the first: a
 * beat, a ticking clock). Across lines, sounds that start within 60 ms of each other, or were placed for the same
 * moment, are one hit; a hit that lands on a gesture's hit is heard with it.
 * @param {object[]} sorted placed sounds sorted by start
 * @returns {{ start: number, size: number, label: string }[]}
 */
export function soundGestures(sorted) {
  const lines = new Map();
  for (const p of sorted) {
    const line = lines.get(p.type) ?? [];
    const last = line.at(-1);
    if (last && p.start - last.at(-1).start <= LAYERED) last.push(p);
    else line.push([p]);
    lines.set(p.type, line);
  }
  const events = [];
  const singles = [];
  for (const [type, hits] of lines) {
    const at = hits.map((h) => h[0].start);
    // quick runs first, so a slow pulse never takes the first hit of a flurry
    const quick = new Array(at.length).fill(false);
    for (let i = 0; i < at.length;) {
      let k = i;
      while (k + 1 < at.length && at[k + 1] - at[k] <= FLURRY) k++;
      if (k - i >= 2) quick.fill(true, i, k + 1);
      i = k + 1;
    }
    for (let i = 0; i < at.length;) {
      let k = i;
      let label = `${type} flurry`;
      if (quick[i]) {
        while (k + 1 < at.length && quick[k + 1] && at[k + 1] - at[k] <= FLURRY) k++;
      } else if (i + 1 < at.length && !quick[i + 1] && at[i + 1] - at[i] <= PULSE) {
        const gap = at[i + 1] - at[i];
        k = i + 1;
        while (k + 1 < at.length && !quick[k + 1] && Math.abs(at[k + 1] - at[k] - gap) <= gap * 0.25) k++;
        label = `${type} pulse`;
      }
      if (k - i >= 2) {
        const gaps = at.slice(i + 1, k + 1).map((t, j) => t - at[i + j]);
        const steady = gaps.every((g) => Math.abs(g - gaps[0]) <= gaps[0] * 0.25);
        events.push({ start: at[i], size: k - i + 1, label: steady ? `${type} pulse` : label, sounds: hits.slice(i, k + 1).flat() });
        i = k + 1;
      } else {
        singles.push(hits[i]);
        i += 1;
      }
    }
  }
  const together = (a, b) => Math.abs(a.start - b.start) <= LAYERED
    || (typeof a.t === 'number' && typeof b.t === 'number' && Math.abs(a.t - b.t) <= SAME_MOMENT);
  for (const hit of singles.sort((a, b) => a[0].start - b[0].start)) {
    const host = events.find((e) => e.sounds.some((q) => hit.some((p) => together(p, q))));
    if (host) host.sounds.push(...hit);
    else events.push({ start: hit[0].start, size: 1, label: hit[0].type, sounds: [...hit] });
  }
  return events.sort((a, b) => a.start - b.start).map(({ start, size, label }) => ({ start, size, label }));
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
  // the crowd is counted in gestures, as an ear groups sounds: layered hits are one, a quick run or a steady pulse of
  // one sound (a roll, a count, a beat) is one; the densest ten seconds are reported
  const gestures = soundGestures(sorted);
  let densest = null;
  for (const g of gestures) {
    const inWindow = gestures.filter((x) => x.start >= g.start && x.start < g.start + 10);
    if (!densest || inWindow.length > densest.list.length) densest = { from: g.start, list: inWindow };
  }
  if (densest && densest.list.length > 8) {
    const kinds = {};
    for (const g of densest.list) kinds[g.label] = (kinds[g.label] ?? 0) + 1;
    const makeup = Object.entries(kinds).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${n} ${k}`).join(', ');
    items.push({ kind: 'density', status: 'warn', from: densest.from, count: densest.list.length, message: `${densest.list.length} sound events in the 10 s from ${densest.from.toFixed(1)} s (${makeup}): crowded` });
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
