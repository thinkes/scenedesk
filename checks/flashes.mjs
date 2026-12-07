// Flashes (WCAG 2.3.1): the finished film is decoded at 64 × 36 and looked at through nine quarter-frame windows
// (a 3 × 3 grid at half-window steps). In each, a general flash is a pair of opposing changes of at least 0.1
// in relative luminance whose darker state is below 0.8; a red flash is a pair of opposing transitions to or
// from a saturated red (R / (R + G + B) ≥ 0.8) with a change of more than 0.2 in u′v′ chromaticity. More than
// three of either in any one second fails.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { decodeFrames } from '../lib/ffmpeg.mjs';

const W = 64;
const H = 36;
const lin = (c) => {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};

/** Per frame, per window: { Y, red, u, v }. */
export function windowsOf(frames) {
  const wins = [];
  for (const y0 of [0, 9, 18]) for (const x0 of [0, 16, 32]) wins.push([x0, y0]);
  return frames.map((buf) => wins.map(([x0, y0]) => {
    let Y = 0;
    let R = 0;
    let G = 0;
    let B = 0;
    let lr = 0;
    let lg = 0;
    let lb = 0;
    const n = 32 * 18;
    for (let y = y0; y < y0 + 18; y++) {
      for (let x = x0; x < x0 + 32; x++) {
        const i = (y * W + x) * 3;
        const r = lin(buf[i]);
        const g = lin(buf[i + 1]);
        const b = lin(buf[i + 2]);
        Y += 0.2126 * r + 0.7152 * g + 0.0722 * b;
        R += buf[i];
        G += buf[i + 1];
        B += buf[i + 2];
        lr += r;
        lg += g;
        lb += b;
      }
    }
    const X = 0.4124 * lr + 0.3576 * lg + 0.1805 * lb;
    const Yc = 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
    const Z = 0.0193 * lr + 0.1192 * lg + 0.9505 * lb;
    const d = X + 15 * Yc + 3 * Z || 1;
    return { Y: Y / n, red: R / (R + G + B || 1) >= 0.8, u: (4 * X) / d, v: (9 * Yc) / d };
  }));
}

/** The times of general and red transitions in one window's series. */
export function transitionsOf(series, fps) {
  // a change is a move of at least 0.1 from the last extreme against the trend; the first change counts too
  const general = [];
  let lo = series[0].Y;
  let hi = series[0].Y;
  let ext = series[0].Y;
  let trend = 0;
  const change = (k, from, to, dir) => {
    if (Math.min(from, to) < 0.8) general.push(k / fps);
    trend = dir;
    ext = to;
  };
  for (let k = 1; k < series.length; k++) {
    const y = series[k].Y;
    if (trend === 0) {
      lo = Math.min(lo, y);
      hi = Math.max(hi, y);
      if (y - lo >= 0.1) change(k, lo, y, 1);
      else if (hi - y >= 0.1) change(k, hi, y, -1);
    } else if (trend > 0) {
      if (y > ext) ext = y;
      else if (ext - y >= 0.1) change(k, ext, y, -1);
    } else if (y < ext) ext = y;
    else if (y - ext >= 0.1) change(k, ext, y, 1);
  }
  const red = [];
  let state = series[0];
  for (let k = 1; k < series.length; k++) {
    const s = series[k];
    if (s.red !== state.red) {
      if (Math.hypot(s.u - state.u, s.v - state.v) > 0.2) red.push(k / fps);
      state = s;
    }
  }
  return { general, red };
}

/** More than three flashes (pairs of transitions) in any one second: the first time it happens, or null. */
export function tooMany(times) {
  for (let i = 0; i < times.length; i++) {
    const within = times.filter((t) => t >= times[i] && t < times[i] + 1).length;
    if (Math.floor(within / 2) > 3) return { t: times[i], flashes: Math.floor(within / 2) };
  }
  return null;
}

export function flashFindings(frames, fps) {
  const per = windowsOf(frames);
  const items = [];
  for (let w = 0; w < 9; w++) {
    const { general, red } = transitionsOf(per.map((f) => f[w]), fps);
    for (const [kind, times] of [['general', general], ['red', red]]) {
      const bad = tooMany(times);
      if (bad) items.push({ kind, window: w, t: Math.round(bad.t * 100) / 100, flashes: bad.flashes, message: `${bad.flashes} ${kind} flashes in the second from ${bad.t.toFixed(2)} s (window ${w + 1} of 9); at most 3` });
    }
  }
  return {
    name: 'flashes',
    status: items.length ? 'fail' : 'pass',
    summary: items.length ? items[0].message : 'no more than three flashes in any second',
    items,
  };
}

export async function run(film) {
  const file = [join(film.dir, 'out', 'film.mp4'), join(film.dir, 'out', 'picture.mp4')].find(existsSync);
  if (!file) return { name: 'flashes', status: 'info', summary: 'no rendered film yet: run `scenedesk render`', items: [] };
  const { frames } = await decodeFrames(file, { width: W, height: H });
  return flashFindings(frames, film.json.fps ?? 24);
}
