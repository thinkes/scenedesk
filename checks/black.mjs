// Black frames: no span of 0.2 s or more is black (ffmpeg's blackdetect, pixels below 10 %), which would read as
// a fault or a dropped picture.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { runFfmpeg } from '../lib/ffmpeg.mjs';

export function blackSpans(stderr) {
  return [...String(stderr).matchAll(/black_start:([\d.]+)\s+black_end:([\d.]+)\s+black_duration:([\d.]+)/g)].map((m) => ({ from: Number(m[1]), to: Number(m[2]), duration: Number(m[3]) }));
}

export async function run(film) {
  const file = [join(film.dir, 'out', 'film.mp4'), join(film.dir, 'out', 'picture.mp4')].find(existsSync);
  if (!file) return { name: 'black', status: 'info', summary: 'no rendered film yet', items: [] };
  const { stderr } = await runFfmpeg(['-nostats', '-i', file, '-vf', 'blackdetect=d=0.2:pix_th=0.10', '-an', '-f', 'null', '-']);
  const spans = blackSpans(stderr);
  return {
    name: 'black',
    status: spans.length ? 'fail' : 'pass',
    summary: spans.length ? spans.map((s) => `black from ${s.from.toFixed(2)} to ${s.to.toFixed(2)} s`).join('; ') : 'no black spans of 0.2 s or more',
    items: spans,
  };
}
