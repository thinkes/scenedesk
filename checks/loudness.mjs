// Loudness: the master is within 1 LU of the film's target (−14 LUFS by default) and its true peak at or under
// the ceiling (−1 dBTP), measured with ffmpeg's EBU R128 meter.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { measureLoudness } from '../lib/ffmpeg.mjs';

export async function run(film) {
  const file = [join(film.dir, 'out', 'film.mp4'), join(film.dir, 'mix', 'master.wav')].find(existsSync);
  if (!file) return { name: 'loudness', status: 'info', summary: 'no master yet: run `scenedesk master`', items: [] };
  const target = film.settings?.loudness?.integrated ?? -14;
  const ceiling = film.settings?.loudness?.truePeak ?? -1;
  const m = await measureLoudness(file);
  const items = [];
  if (!(Math.abs(m.integrated - target) <= 1)) items.push({ what: 'integrated', got: m.integrated, want: target });
  if (!(m.truePeak <= ceiling + 0.1)) items.push({ what: 'true peak', got: m.truePeak, want: ceiling });
  return {
    name: 'loudness',
    status: items.length ? 'fail' : 'pass',
    summary: `${m.integrated.toFixed(1)} LUFS (target ${target}), true peak ${m.truePeak.toFixed(1)} dBTP (ceiling ${ceiling}), range ${Number.isFinite(m.range) ? m.range.toFixed(1) : '?'} LU`,
    items: [{ file: file.endsWith('.mp4') ? 'out/film.mp4' : 'mix/master.wav', ...m }, ...items],
  };
}
